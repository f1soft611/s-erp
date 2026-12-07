-- 20261205_003 개발 DB 재고 보정: 재고 연결 이전 입고분을 기초재고 문서로 입력해 재고(수불 이력·현재고)에 반영
-- 목적: 재고 도입(2026-12-04) 이전에 저장된 유효 입고 상세 37행(수량 244)은 수불 이력·현재고가 없다.
--       입고·출고 이력 기준 예상 재고와 현재고를 맞추기 위해, 이 행들을 기초재고 문서 1건으로 입력한다.
-- 근거: 오너 지시(2026-12-05) "지금 입고 출고된 data로 재고data를 보정하라. 재고가 생기는 품목이 있다면 기초재고를 입력하여 보정하라"
-- 대상: s-erp_central_dev 전용(다른 DB면 중단). 신규 행만 추가하며 기존 행은 바꾸지 않는다.
--   tb_stock_opening_hd 1행, tb_stock_opening_dt 35행, tb_stock_ledger 35행(OPENING), tb_stock_onhand 35행 증감, tb_id_sequence(STOCK_OPENING_NO)
-- 읽기 전용 MCP 확인(2026-12-05): 현재고 4행(합 234,894)=입고 수불 4건. 유효 입고 상세 중 수불 이력이 없는 행 37개(품목 7종, 수량 244, LOT 35개).
--   유효(use_at='Y') 출고는 0건(출고 6건 모두 취소) → 출고 차감 없음. 예상 재고 − 현재고 = 244, 음수 품목 없음.
-- 규칙: 입고 상세에 이미 발급된 LOT(lot_no)를 그대로 쓴다(새 LOT 발급 없음). (품목, 창고, Location, LOT)별로 수량을 합산해 1행으로 입력한다.
--       기준일=2026-12-05, 제조일 없음(입고 상세에도 없음). 번호는 기초재고 채번(SB-YYYYMMDD-NNNN)과 같은 방식으로 발급한다.
-- 선행: 20261205_1100(기초재고 테이블), 20261202_003·004(재고 테이블), 20261204_014(Location)
-- rollback: db/migrations/20261205_1300_correct_stock_by_opening_dev_data_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF current_database() <> 's-erp_central_dev' THEN
        RAISE EXCEPTION '개발 DB(s-erp_central_dev) 전용 스크립트입니다. 현재: %', current_database();
    END IF;
    IF to_regclass('public.tb_stock_opening_hd') IS NULL THEN
        RAISE EXCEPTION '선행 스크립트(20261205_1100)가 적용되지 않았습니다.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_stock_opening_hd WHERE remark = '입고 이력 보정(재고 연결 이전 입고분)') THEN
        RAISE EXCEPTION '보정 기초재고가 이미 있습니다. 중복 실행을 막기 위해 중단합니다.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.tb_purchase_receipt_dt d
        JOIN public.tb_purchase_receipt_hd h ON h.purchase_receipt_id = d.purchase_receipt_id AND h.tenant_id = d.tenant_id
        LEFT JOIN public.tb_material_lot l ON l.tenant_id = d.tenant_id AND l.lot_no = d.lot_no
        WHERE h.use_at = 'Y' AND l.lot_id IS NULL
          AND NOT EXISTS (SELECT 1 FROM public.tb_stock_ledger s
                          WHERE s.source_type = 'PURCHASE_RECEIPT' AND s.source_detail_id = d.purchase_receipt_detail_id)
    ) THEN
        RAISE EXCEPTION 'LOT가 없는 보정 대상 입고 행이 있습니다. 중단합니다.';
    END IF;
END
$preflight$;

CREATE TEMP TABLE tmp_stock_correct ON COMMIT DROP AS
SELECT d.tenant_id,
       d.material_id,
       d.warehouse_id,
       COALESCE(d.location_code, '') AS location_code,
       l.lot_id,
       l.lot_no,
       l.expire_dt,
       sum(d.receipt_qty) AS qty
FROM public.tb_purchase_receipt_dt d
JOIN public.tb_purchase_receipt_hd h ON h.purchase_receipt_id = d.purchase_receipt_id AND h.tenant_id = d.tenant_id
JOIN public.tb_material_lot l ON l.tenant_id = d.tenant_id AND l.lot_no = d.lot_no
WHERE h.use_at = 'Y'
  AND NOT EXISTS (SELECT 1 FROM public.tb_stock_ledger s
                  WHERE s.source_type = 'PURCHASE_RECEIPT' AND s.source_detail_id = d.purchase_receipt_detail_id)
GROUP BY d.tenant_id, d.material_id, d.warehouse_id, COALESCE(d.location_code, ''), l.lot_id, l.lot_no, l.expire_dt;

DO $do$
DECLARE
    v_tenant  BIGINT;
    v_seq     BIGINT;
    v_no      TEXT;
    v_hd      BIGINT;
BEGIN
    FOR v_tenant IN SELECT DISTINCT tenant_id FROM tmp_stock_correct ORDER BY 1 LOOP
        INSERT INTO public.tb_id_sequence (generator_key, scope_key_1, scope_key_2, last_issued_value)
        VALUES ('STOCK_OPENING_NO', v_tenant::text, '20261205', 1)
        ON CONFLICT (generator_key, scope_key_1, scope_key_2) DO UPDATE
        SET last_issued_value = public.tb_id_sequence.last_issued_value + 1, updated_at = CURRENT_TIMESTAMP
        RETURNING last_issued_value INTO v_seq;
        v_no := 'SB-20261205-' || lpad(v_seq::text, 4, '0');

        INSERT INTO public.tb_stock_opening_hd (tenant_id, opening_no, opening_dt, remark, created_by)
        VALUES (v_tenant, v_no, DATE '2026-12-05', '입고 이력 보정(재고 연결 이전 입고분)', 'SYSTEM')
        RETURNING stock_opening_id INTO v_hd;

        INSERT INTO public.tb_stock_opening_dt (stock_opening_id, tenant_id, line_no, material_id, warehouse_id,
                                                location_code, opening_qty, manufacture_dt, expire_dt, lot_id, lot_no,
                                                remark, created_by)
        SELECT v_hd, c.tenant_id,
               row_number() OVER (ORDER BY c.material_id, c.warehouse_id, c.location_code, c.lot_id),
               c.material_id, c.warehouse_id, c.location_code, c.qty, NULL, c.expire_dt, c.lot_id, c.lot_no,
               '입고 이력 보정', 'SYSTEM'
        FROM tmp_stock_correct c WHERE c.tenant_id = v_tenant;

        -- 수불 이력(OPENING, +). 서비스(StockLedgerService.post)와 같은 값 규칙.
        INSERT INTO public.tb_stock_ledger (tenant_id, posting_dt, io_type, io_sign, io_qty, warehouse_id, location_code,
                                            material_id, lot_id, source_type, source_id, source_detail_id, source_no,
                                            created_by, created_at)
        SELECT d.tenant_id, DATE '2026-12-05', 'OPENING', 1, d.opening_qty, d.warehouse_id, d.location_code,
               d.material_id, d.lot_id, 'STOCK_OPENING', d.stock_opening_id, d.stock_opening_detail_id, v_no,
               'SYSTEM', CURRENT_TIMESTAMP
        FROM public.tb_stock_opening_dt d WHERE d.stock_opening_id = v_hd;

        -- 현재고(없으면 만들고 있으면 더한다).
        INSERT INTO public.tb_stock_onhand (tenant_id, warehouse_id, location_code, material_id, lot_id, stock_qty,
                                            created_by, created_at)
        SELECT d.tenant_id, d.warehouse_id, d.location_code, d.material_id, d.lot_id, d.opening_qty,
               'SYSTEM', CURRENT_TIMESTAMP
        FROM public.tb_stock_opening_dt d WHERE d.stock_opening_id = v_hd
        ON CONFLICT (tenant_id, warehouse_id, location_code, material_id, lot_id) DO UPDATE
        SET stock_qty = public.tb_stock_onhand.stock_qty + EXCLUDED.stock_qty,
            updated_by = 'SYSTEM', updated_at = CURRENT_TIMESTAMP;
    END LOOP;
END
$do$;

-- 사후 점검: 보정 후 유효 입고 − 유효 출고 = 현재고(품목·창고별)여야 한다.
DO $verify$
DECLARE
    v_bad INTEGER;
BEGIN
    SELECT count(*) INTO v_bad FROM (
        SELECT COALESCE(r.material_id, o.material_id) mid, COALESCE(r.warehouse_id, o.warehouse_id) wid,
               COALESCE(r.q, 0) - COALESCE(x.q, 0) AS expected, COALESCE(o.q, 0) AS onhand
        FROM (SELECT d.material_id, d.warehouse_id, sum(d.receipt_qty) q
              FROM public.tb_purchase_receipt_dt d
              JOIN public.tb_purchase_receipt_hd h ON h.purchase_receipt_id = d.purchase_receipt_id AND h.tenant_id = d.tenant_id
              WHERE h.use_at = 'Y' GROUP BY 1, 2) r
        FULL JOIN (SELECT material_id, warehouse_id, sum(stock_qty) q FROM public.tb_stock_onhand GROUP BY 1, 2) o
               ON o.material_id = r.material_id AND o.warehouse_id = r.warehouse_id
        LEFT JOIN (SELECT rq.material_id, od.warehouse_id, sum(od.outbound_qty) q
                   FROM public.tb_purchase_outbound_dt od
                   JOIN public.tb_purchase_outbound_hd oh ON oh.purchase_outbound_id = od.purchase_outbound_id AND oh.tenant_id = od.tenant_id
                   JOIN public.tb_purchase_outbound_request_dt rq ON rq.purchase_outbound_request_detail_id = od.purchase_outbound_request_detail_id AND rq.tenant_id = od.tenant_id
                   WHERE oh.use_at = 'Y' GROUP BY 1, 2) x
               ON x.material_id = COALESCE(r.material_id, o.material_id) AND x.warehouse_id = COALESCE(r.warehouse_id, o.warehouse_id)
    ) t WHERE t.expected <> t.onhand;
    IF v_bad > 0 THEN
        RAISE EXCEPTION '보정 후에도 예상 재고와 현재고가 다른 품목·창고가 % 건 있습니다. 전체 롤백합니다.', v_bad;
    END IF;
END
$verify$;

COMMIT;
