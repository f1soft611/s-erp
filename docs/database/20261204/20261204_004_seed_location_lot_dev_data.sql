-- 20261204_004 개발 DB 시험 데이터: 품목 LOT 관리 90/10, 기존 입고 LOT 소급 생성, 창고별 Location 20개, 품목 기본 위치 80%
-- 대상: s-erp_central_dev 전용(다른 DB면 중단). 사용자 지시(2026-12-04):
--   1) 품목마스터 90%는 LOT 관리(Y), 10%는 관리 안 함(N)
--   2) 이미 입고된 품목의 LOT 번호를 생성하고, Location은 미지정('')으로 둔다
--   3) 창고마다 Location 20개를 적당한 이름으로 만든다
--   4) 품목의 80%는 Location(기본 위치)도 지정한다
-- 읽기 전용 MCP 확인(2026-12-04): 품목 103개 모두 lot_management_at='N', tb_material_lot 0행,
--   MATERIAL_LOT 순번 0행, 입고 상세 54행(유효 37·취소 17) lot_no 없음·location_code ''(20261204_003 적용 후),
--   창고 10개(사용 4: 001 자재·002 생산현장·003 제품·004 외주), 사용자 Location 0행.
-- 규칙: LOT 번호는 MaterialLotNoRule과 같다(관리품목 약어+년4+월1+일1+36진수 순번4, 미관리 X+품목코드).
-- 선행: 20261202_002(tb_material_lot), 20261204_003(Location). 한 번만 실행한다(preflight에서 중복 실행을 막는다).
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF current_database() <> 's-erp_central_dev' THEN
        RAISE EXCEPTION '개발 DB(s-erp_central_dev) 전용 스크립트입니다. 현재: %', current_database();
    END IF;
    IF to_regclass('public.tb_warehouse_location') IS NULL OR to_regclass('public.tb_material_lot') IS NULL THEN
        RAISE EXCEPTION '선행 스크립트(20261202_002, 20261204_003)가 적용되지 않았습니다.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_material_info WHERE lot_management_at <> 'N') THEN
        RAISE EXCEPTION 'LOT 관리 품목이 이미 있습니다. 기존 설정을 덮어쓰지 않도록 중단합니다.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_material_lot)
       OR EXISTS (SELECT 1 FROM public.tb_id_sequence WHERE generator_key = 'MATERIAL_LOT')
       OR EXISTS (SELECT 1 FROM public.tb_purchase_receipt_dt WHERE lot_no IS NOT NULL AND lot_no <> '') THEN
        RAISE EXCEPTION 'LOT 데이터가 이미 있습니다. 중복 생성을 막기 위해 중단합니다.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_warehouse_location WHERE system_at = 'N')
       OR EXISTS (SELECT 1 FROM public.tb_warehouse_location_material) THEN
        RAISE EXCEPTION '사용자 Location 또는 품목 지정이 이미 있습니다. 중단합니다.';
    END IF;
END
$preflight$;

-- 1) 품목 LOT 관리: 품목코드 순 10번째마다(약 10%) 'N', 나머지(약 90%) 'Y'
WITH ranked AS (
    SELECT material_id, tenant_id,
           row_number() OVER (PARTITION BY tenant_id ORDER BY material_code, material_id) AS rn
      FROM public.tb_material_info
)
UPDATE public.tb_material_info m
   SET lot_management_at = CASE WHEN r.rn % 10 = 0 THEN 'N' ELSE 'Y' END
  FROM ranked r
 WHERE r.material_id = m.material_id
   AND r.tenant_id = m.tenant_id;

-- 2) 기존 입고 LOT 소급 생성(취소된 입고 포함: 앱도 입고 등록 때 LOT를 발급하고 취소해도 LOT는 남긴다)
CREATE TEMP TABLE seed_receipt_rows ON COMMIT DROP AS
SELECT d.purchase_receipt_detail_id, d.tenant_id, d.material_id, d.manufacture_dt,
       h.receipt_dt, h.purchase_receipt_id, d.line_no,
       m.material_code, m.lot_management_at, m.expiryed_status, m.expiryed_count,
       (SELECT btrim(i.item_nm_abbr)
          FROM public.tb_common_code_item i
          JOIN public.tb_common_code_group g ON g.common_code_group_id = i.group_id AND g.tenant_id = i.tenant_id
         WHERE i.tenant_id = m.tenant_id AND g.group_code = 'ITEM_TYPE'
           AND i.item_code = m.material_type_code AND i.use_at = 'Y'
         ORDER BY i.sort_order NULLS LAST, i.common_code_item_id
         LIMIT 1) AS abbr
  FROM public.tb_purchase_receipt_dt d
  JOIN public.tb_purchase_receipt_hd h ON h.purchase_receipt_id = d.purchase_receipt_id AND h.tenant_id = d.tenant_id
  JOIN public.tb_material_info m ON m.material_id = d.material_id AND m.tenant_id = d.tenant_id;

DO $abbr_check$
BEGIN
    IF EXISTS (SELECT 1 FROM seed_receipt_rows WHERE lot_management_at = 'Y' AND (abbr IS NULL OR abbr = '')) THEN
        RAISE EXCEPTION 'LOT 관리 품목의 품목계정 약어(ITEM_TYPE item_nm_abbr)가 없습니다.';
    END IF;
END
$abbr_check$;

-- 2-1) 관리품목: 입고 행마다 새 LOT. 순번은 (약어, 입고일) 단위로 입고ID·행번호 순서
CREATE TEMP TABLE seed_managed_lots ON COMMIT DROP AS
SELECT r.*,
       row_number() OVER (PARTITION BY r.tenant_id, r.abbr, r.receipt_dt
                          ORDER BY r.purchase_receipt_id, r.line_no, r.purchase_receipt_detail_id) AS seq
  FROM seed_receipt_rows r
 WHERE r.lot_management_at = 'Y';

ALTER TABLE seed_managed_lots ADD COLUMN lot_no varchar(50);
UPDATE seed_managed_lots s
   SET lot_no = s.abbr
             || to_char(s.receipt_dt, 'YYYY')
             || substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', extract(month FROM s.receipt_dt)::int + 1, 1)
             || substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', extract(day FROM s.receipt_dt)::int + 1, 1)
             || substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((s.seq / 46656) % 36 + 1)::int, 1)
             || substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((s.seq / 1296) % 36 + 1)::int, 1)
             || substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((s.seq / 36) % 36 + 1)::int, 1)
             || substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', (s.seq % 36 + 1)::int, 1);

INSERT INTO public.tb_material_lot
    (tenant_id, material_id, lot_no, manufacture_dt, expire_dt, receipt_dt, use_at, remark, created_by, created_at)
SELECT s.tenant_id, s.material_id, s.lot_no, s.manufacture_dt,
       CASE WHEN s.manufacture_dt IS NULL OR s.expiryed_count IS NULL OR s.expiryed_count <= 0 THEN NULL
            WHEN s.expiryed_status = 'DAY' THEN s.manufacture_dt + s.expiryed_count
            WHEN s.expiryed_status = 'MONTH' THEN (s.manufacture_dt + make_interval(months => s.expiryed_count))::date
            WHEN s.expiryed_status = 'YEAR' THEN (s.manufacture_dt + make_interval(years => s.expiryed_count))::date
            ELSE NULL END,
       s.receipt_dt, 'Y', '기존 입고 LOT 소급 생성(20261204_004)', 'seed:20261204-004', CURRENT_TIMESTAMP
  FROM seed_managed_lots s;

-- 순번 행: 앱(MaterialLotSequenceIssuer)이 다음 번호를 이어서 발급하도록 마지막 값을 남긴다
INSERT INTO public.tb_id_sequence (generator_key, scope_key_1, scope_key_2, last_issued_value, created_at, updated_at)
SELECT 'MATERIAL_LOT', s.tenant_id::text, s.abbr || '-' || to_char(s.receipt_dt, 'YYYYMMDD'), max(s.seq),
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  FROM seed_managed_lots s
 GROUP BY s.tenant_id, s.abbr, s.receipt_dt
ON CONFLICT (generator_key, scope_key_1, scope_key_2) DO UPDATE
   SET last_issued_value = GREATEST(public.tb_id_sequence.last_issued_value, EXCLUDED.last_issued_value),
       updated_at = CURRENT_TIMESTAMP;

UPDATE public.tb_purchase_receipt_dt d
   SET lot_no = s.lot_no
  FROM seed_managed_lots s
 WHERE s.purchase_receipt_detail_id = d.purchase_receipt_detail_id;

-- 2-2) 미관리 품목: X+품목코드 고정 LOT 1개(최초 입고일)
INSERT INTO public.tb_material_lot
    (tenant_id, material_id, lot_no, manufacture_dt, expire_dt, receipt_dt, use_at, remark, created_by, created_at)
SELECT r.tenant_id, r.material_id, 'X' || btrim(r.material_code), NULL, NULL, min(r.receipt_dt), 'Y',
       '기존 입고 LOT 소급 생성(20261204_004)', 'seed:20261204-004', CURRENT_TIMESTAMP
  FROM seed_receipt_rows r
 WHERE r.lot_management_at = 'N'
 GROUP BY r.tenant_id, r.material_id, r.material_code
ON CONFLICT (tenant_id, lot_no) DO NOTHING;

UPDATE public.tb_purchase_receipt_dt d
   SET lot_no = 'X' || btrim(r.material_code)
  FROM seed_receipt_rows r
 WHERE r.purchase_receipt_detail_id = d.purchase_receipt_detail_id
   AND r.lot_management_at = 'N';

-- 2-3) 기존 입고·가입고 Location은 미지정('')으로 둔다(20261204_003 기본값과 같음, 명시적으로 정리)
UPDATE public.tb_purchase_receipt_dt SET location_code = '' WHERE location_code <> '';
UPDATE public.tb_purchase_arrival_dt SET location_code = '' WHERE location_code <> '';

-- 3) 창고마다 Location 20개: A~D 구역 × 01~05 (코드 A-01, 이름 "A구역 01번 랙")
INSERT INTO public.tb_warehouse_location
    (tenant_id, warehouse_id, location_code, location_name, system_at, use_at, sort_order, remark, created_at)
SELECT w.tenant_id, w.warehouse_id,
       z.zone || '-' || lpad(n.no::text, 2, '0'),
       z.zone || '구역 ' || lpad(n.no::text, 2, '0') || '번 랙',
       'N', 'Y', z.zone_order * 100 + n.no * 10,
       'seed:20261204-004', CURRENT_TIMESTAMP
  FROM public.tb_warehouse w
 CROSS JOIN (VALUES ('A', 1), ('B', 2), ('C', 3), ('D', 4)) AS z(zone, zone_order)
 CROSS JOIN generate_series(1, 5) AS n(no)
ON CONFLICT (tenant_id, warehouse_id, location_code) DO NOTHING;

-- 4) 품목 기본 위치: 사용 중 창고(use_at='Y', disuse_at='N')마다 품목의 80%(품목코드 순 5번째마다 제외)에
--    기본 위치 1개를 지정한다. 위치는 그 창고의 20개 Location을 품목 순서대로 돌아가며 배정한다.
WITH items AS (
    SELECT material_id, tenant_id,
           row_number() OVER (PARTITION BY tenant_id ORDER BY material_code, material_id) AS rn
      FROM public.tb_material_info
), slots AS (
    SELECT l.tenant_id, l.warehouse_id, l.location_code,
           row_number() OVER (PARTITION BY l.tenant_id, l.warehouse_id ORDER BY l.sort_order, l.location_code) - 1 AS slot
      FROM public.tb_warehouse_location l
     WHERE l.system_at = 'N' AND l.remark = 'seed:20261204-004'
), houses AS (
    SELECT tenant_id, warehouse_id,
           row_number() OVER (PARTITION BY tenant_id ORDER BY warehouse_id) - 1 AS house_no
      FROM public.tb_warehouse
     WHERE use_at = 'Y' AND disuse_at = 'N'
)
INSERT INTO public.tb_warehouse_location_material
    (tenant_id, warehouse_id, location_code, material_id, default_at, created_at)
SELECT i.tenant_id, h.warehouse_id, s.location_code, i.material_id, 'Y', CURRENT_TIMESTAMP
  FROM items i
  JOIN houses h ON h.tenant_id = i.tenant_id
  JOIN slots s ON s.tenant_id = i.tenant_id AND s.warehouse_id = h.warehouse_id
              AND s.slot = (i.rn - 1 + h.house_no * 5) % 20
 WHERE i.rn % 5 <> 0
ON CONFLICT DO NOTHING;

-- 5) 검증
DO $verify$
DECLARE
    v_items BIGINT; v_lot_y BIGINT; v_receipts BIGINT; v_receipt_lots BIGINT; v_orphan BIGINT;
    v_wh BIGINT; v_locs BIGINT; v_active BIGINT; v_assigned BIGINT; v_dup_default BIGINT;
BEGIN
    SELECT count(*), count(*) FILTER (WHERE lot_management_at = 'Y') INTO v_items, v_lot_y FROM public.tb_material_info;
    SELECT count(*), count(*) FILTER (WHERE lot_no IS NOT NULL AND lot_no <> '') INTO v_receipts, v_receipt_lots
      FROM public.tb_purchase_receipt_dt;
    SELECT count(*) INTO v_orphan FROM public.tb_purchase_receipt_dt d
     WHERE NOT EXISTS (SELECT 1 FROM public.tb_material_lot l
                        WHERE l.tenant_id = d.tenant_id AND l.lot_no = d.lot_no AND l.material_id = d.material_id);
    SELECT count(*) INTO v_wh FROM public.tb_warehouse;
    SELECT count(*) INTO v_locs FROM public.tb_warehouse_location WHERE system_at = 'N';
    SELECT count(*) INTO v_active FROM public.tb_warehouse WHERE use_at = 'Y' AND disuse_at = 'N';
    SELECT count(*) INTO v_assigned FROM public.tb_warehouse_location_material WHERE default_at = 'Y';
    SELECT count(*) INTO v_dup_default FROM (
        SELECT tenant_id, warehouse_id, material_id FROM public.tb_warehouse_location_material
         WHERE default_at = 'Y' GROUP BY 1, 2, 3 HAVING count(*) > 1) x;
    IF v_receipt_lots <> v_receipts OR v_orphan <> 0 THEN
        RAISE EXCEPTION 'LOT가 없는 입고 행이 있습니다(%/%, 불일치 %).', v_receipt_lots, v_receipts, v_orphan;
    END IF;
    IF v_locs <> v_wh * 20 THEN
        RAISE EXCEPTION 'Location 수가 맞지 않습니다(% <> 창고 % × 20).', v_locs, v_wh;
    END IF;
    IF v_dup_default <> 0 THEN
        RAISE EXCEPTION '품목+창고 기본 위치가 2개 이상인 경우가 있습니다(%).', v_dup_default;
    END IF;
    RAISE NOTICE '품목 %개 중 LOT 관리 %개, 입고 LOT %/%행, Location %개(창고 %개 × 20), 기본 위치 %건(사용 창고 %개)',
        v_items, v_lot_y, v_receipt_lots, v_receipts, v_locs, v_wh, v_assigned, v_active;
END
$verify$;

COMMIT;
