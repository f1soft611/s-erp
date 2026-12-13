-- 20261211_001 재고 정책 시드: WMS(창고 Location) 사용 + 재고마감 기준 (s-erp_central)
-- 목적: 다중 LOT·Location·재고마감 시나리오를 시험할 수 있도록 작업 테넌트에 재고 정책 2개를 "시스템 필수 정책"으로 만든다.
--   WAREHOUSE_MANAGE_LOCATION  BOOLEAN  true     (WMS 사용. 사양서 20261204_014 5절)
--   STOCK_CLOSING_TYPE         SELECT   "month"  (재고마감 기준 day/month/year. 사양서 20261207_008 2절, 정책이 없을 때의 기본값과 같다)
--   두 행 모두 system_policy_at='Y'(시스템 필수: 화면·API 삭제 불가, 정의 잠금, 값만 변경), platform_only_at='N'
--   (서비스는 시스템 필수 정책을 플랫폼 전용으로 지정하지 못하게 막는다: SystemPolicyServiceImpl.resolvePlatformOnlyAt).
-- 근거: docs/spec/20261204/20261204_014_창고Location_품목기본위치_상세사양서.md 5절, docs/spec/20261207/20261207_008_재고입출마감_상세사양서.md 2절
-- 대상 DB: s-erp_central (current_database() 확인, 다르면 중단)
-- 대상 테이블: tb_system_policy (행 추가만, 스키마 변경 없음). 대상 테넌트는 아래 "대상 테넌트" 블록(기본 tenant_id 1).
-- 영향 범위:
--   WMS true: 입고·출고·이동·납품 등 재고 업무에서 Location 지정이 활성화된다(isWarehouseLocationEnabled). 이후 Location이 지정된
--     현재고가 생기면 false로 해제할 수 없다(409, 사양서 20261204_014 5.2).
--   마감 기준 month: 정책 행이 없을 때와 동작이 같다(getStockClosingType 기본 month). 이 시드는 마감을 지정하지 않으며
--     tb_stock_closing에 아무것도 쓰지 않는다. 입출고 제한은 재고입출마감 화면에서 마감을 지정할 때만 생긴다.
-- 선행: tb_system_policy(20261105_004), system_policy_at·platform_only_at(20261201), 재고관리 모듈 STOCK(20261208_1830), tb_stock_closing(20261207_1500)
-- 재실행 안전: 같은 정의의 행이 이미 있으면 건너뛰고 값은 덮어쓰지 않는다(화면에서 바꾼 값 보존).
--   같은 코드가 다른 정의(값 유형·시스템 필수·플랫폼 전용)로 있으면 중단한다(수동 확인 필요).
-- rollback: db/migrations/20261211_1000_stock_location_closing_policy_seed_rollback.sql
--   (이 시드가 넣은 행[created_by IS NULL]만 지운다. Location 재고·수불, 정책 적용 후 마감 이력, month가 아닌 마감 기준이 있으면 중단)
-- 읽기 전용 MCP 확인(2026-12-11, s-erp_central): 테넌트 1개(tenant_id 1, STOCK 모듈 사용), 정책 15행,
--   WAREHOUSE_MANAGE_LOCATION·STOCK_CLOSING_TYPE 행 없음(테넌트 전체), 두 코드의 정책 이력 0행,
--   Location 지정 현재고·수불 0행, tb_stock_closing 4행(CLOSE 2·RELEASE 2, 최신 행 RELEASE = 현재 마감 없음).
BEGIN;
SET LOCAL lock_timeout = '5s';

-- ===== 대상 테넌트 (필요하면 여기만 고친다) =====
CREATE TEMP TABLE seed_target_tenant ON COMMIT DROP AS
SELECT unnest(ARRAY[1]::bigint[]) AS tenant_id;
-- ===============================================

DO $preflight$
DECLARE
    v_bad_tenant bigint;
    v_closing_dt date;
    r record;
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '대상 DB가 s-erp_central이 아닙니다: %', current_database();
    END IF;
    IF to_regclass('public.tb_system_policy') IS NULL OR to_regclass('public.tb_tenant') IS NULL
       OR to_regclass('public.tb_module') IS NULL OR to_regclass('public.tb_stock_closing') IS NULL THEN
        RAISE EXCEPTION '선행 테이블(tb_system_policy, tb_tenant, tb_module, tb_stock_closing)이 없습니다.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'tb_system_policy' AND column_name = 'platform_only_at') THEN
        RAISE EXCEPTION 'tb_system_policy.platform_only_at이 없습니다. 20261201 스크립트를 먼저 적용하세요.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM seed_target_tenant) THEN
        RAISE EXCEPTION '대상 테넌트가 비어 있습니다.';
    END IF;

    SELECT s.tenant_id INTO v_bad_tenant FROM seed_target_tenant s
    WHERE NOT EXISTS (SELECT 1 FROM tb_tenant t WHERE t.tenant_id = s.tenant_id) LIMIT 1;
    IF v_bad_tenant IS NOT NULL THEN
        RAISE EXCEPTION '대상 테넌트 %이(가) tb_tenant에 없습니다.', v_bad_tenant;
    END IF;

    SELECT s.tenant_id INTO v_bad_tenant FROM seed_target_tenant s
    WHERE NOT EXISTS (SELECT 1 FROM tb_module m
                      WHERE m.tenant_id = s.tenant_id AND m.use_at = 'Y' AND upper(m.module_code) = 'STOCK') LIMIT 1;
    IF v_bad_tenant IS NOT NULL THEN
        RAISE EXCEPTION '대상 테넌트 %에 사용 중인 STOCK 모듈이 없습니다. 20261208_1830 이관을 먼저 확인하세요.', v_bad_tenant;
    END IF;

    -- 같은 코드가 다른 정의로 있으면 덮어쓰지 않고 중단한다.
    FOR r IN
        SELECT p.tenant_id, p.policy_code, p.value_type, p.system_policy_at, p.platform_only_at
        FROM tb_system_policy p JOIN seed_target_tenant s ON s.tenant_id = p.tenant_id
        WHERE p.policy_code IN ('WAREHOUSE_MANAGE_LOCATION', 'STOCK_CLOSING_TYPE')
    LOOP
        IF r.system_policy_at <> 'Y' OR r.platform_only_at <> 'N'
           OR (r.policy_code = 'WAREHOUSE_MANAGE_LOCATION' AND r.value_type <> 'BOOLEAN')
           OR (r.policy_code = 'STOCK_CLOSING_TYPE' AND r.value_type <> 'SELECT') THEN
            RAISE EXCEPTION '테넌트 % 정책 %이(가) 다른 정의(유형 %, 시스템 필수 %, 플랫폼 전용 %)로 이미 있습니다. 수동 확인하세요.',
                r.tenant_id, r.policy_code, r.value_type, r.system_policy_at, r.platform_only_at;
        END IF;
        RAISE NOTICE '테넌트 % 정책 %: 이미 있어 건너뜀(값 유지).', r.tenant_id, r.policy_code;
    END LOOP;

    -- 참고: 현재 마감이 걸려 있으면 알린다(이 시드는 마감을 바꾸지 않는다).
    FOR r IN SELECT tenant_id FROM seed_target_tenant LOOP
        SELECT c.closing_dt INTO v_closing_dt FROM tb_stock_closing c
        WHERE c.tenant_id = r.tenant_id ORDER BY c.closing_id DESC LIMIT 1;
        IF v_closing_dt IS NOT NULL THEN
            RAISE NOTICE '테넌트 %: 현재 재고마감 %(포함) 이전 일자의 입출고는 제한됩니다. 시험 전 재고입출마감 화면에서 확인하세요.',
                r.tenant_id, v_closing_dt;
        END IF;
    END LOOP;
END
$preflight$;

-- 1) WMS(창고 Location) 사용: true
INSERT INTO tb_system_policy (
    tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type,
    value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at
)
SELECT s.tenant_id,
       'WAREHOUSE_MANAGE_LOCATION',
       'WMS(창고 Location) 사용',
       '재고관리',
       '사용하면 입고·출고·이동·납품 등 재고 업무에서 창고 Location을 지정해 재고를 관리합니다. Location이 지정된 현재고가 있으면 사용을 해제할 수 없습니다. 다시 사용으로 바꾸는 것은 제한하지 않습니다.',
       'BOOLEAN',
       'true'::jsonb,
       '[]'::jsonb,
       NULL, NULL, '', 1, 'Y', 'N'
FROM seed_target_tenant s
WHERE NOT EXISTS (SELECT 1 FROM tb_system_policy p
                  WHERE p.tenant_id = s.tenant_id AND p.policy_code = 'WAREHOUSE_MANAGE_LOCATION');

-- 2) 재고마감 기준: month (사양서 기본값)
INSERT INTO tb_system_policy (
    tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type,
    value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at
)
SELECT s.tenant_id,
       'STOCK_CLOSING_TYPE',
       '재고마감 기준',
       '재고관리',
       '재고입출마감 화면에서 마감일을 지정하는 단위입니다. 일 마감은 날짜, 월 마감은 월(말일까지), 년 마감은 년(12월 31일까지)을 입력하며 그 날짜까지(포함) 입출고 등록·수정·취소가 제한됩니다. 이 값만으로는 마감되지 않습니다.',
       'SELECT',
       '"month"'::jsonb,
       '[{"value":"day","label":"일 마감"},{"value":"month","label":"월 마감"},{"value":"year","label":"년 마감"}]'::jsonb,
       NULL, NULL, '', 1, 'Y', 'N'
FROM seed_target_tenant s
WHERE NOT EXISTS (SELECT 1 FROM tb_system_policy p
                  WHERE p.tenant_id = s.tenant_id AND p.policy_code = 'STOCK_CLOSING_TYPE');

DO $postcheck$
DECLARE
    v_targets integer;
    v_wms integer;
    v_closing integer;
BEGIN
    SELECT count(*) INTO v_targets FROM seed_target_tenant;
    SELECT count(*) INTO v_wms FROM tb_system_policy p JOIN seed_target_tenant s ON s.tenant_id = p.tenant_id
    WHERE p.policy_code = 'WAREHOUSE_MANAGE_LOCATION' AND p.value_type = 'BOOLEAN'
      AND p.system_policy_at = 'Y' AND p.platform_only_at = 'N';
    SELECT count(*) INTO v_closing FROM tb_system_policy p JOIN seed_target_tenant s ON s.tenant_id = p.tenant_id
    WHERE p.policy_code = 'STOCK_CLOSING_TYPE' AND p.value_type = 'SELECT'
      AND p.value_json #>> '{}' IN ('day', 'month', 'year')
      AND p.system_policy_at = 'Y' AND p.platform_only_at = 'N';
    IF v_wms <> v_targets OR v_closing <> v_targets THEN
        RAISE EXCEPTION '시드 결과 불일치: 대상 테넌트 %, WMS %, 마감 기준 %', v_targets, v_wms, v_closing;
    END IF;
    RAISE NOTICE '재고 정책 시드: 대상 테넌트 %, WAREHOUSE_MANAGE_LOCATION %행, STOCK_CLOSING_TYPE %행', v_targets, v_wms, v_closing;
END
$postcheck$;

COMMIT;

-- 적용 후 확인(읽기 전용, 데이터 행 대신 코드·값·건수만 본다)
-- SELECT current_database();
-- SELECT tenant_id, policy_code, value_type, value_json::text AS value, system_policy_at, platform_only_at, version,
--        (created_by IS NULL) AS seeded
--   FROM tb_system_policy
--  WHERE policy_code IN ('WAREHOUSE_MANAGE_LOCATION', 'STOCK_CLOSING_TYPE')
--  ORDER BY tenant_id, policy_code;
--   기대: 테넌트 1에 2행. WAREHOUSE_MANAGE_LOCATION BOOLEAN true Y/N v1, STOCK_CLOSING_TYPE SELECT "month" Y/N v1, seeded true
-- SELECT tenant_id, count(*) FROM tb_system_policy GROUP BY tenant_id;          -- 기대: 테넌트 1 = 17행(기존 15 + 2)
-- SELECT action_type, closing_type, closing_dt FROM tb_stock_closing
--  WHERE tenant_id = 1 ORDER BY closing_id DESC LIMIT 1;                         -- 시드 전후 동일(이 시드는 마감을 바꾸지 않음)
-- SELECT count(*) FROM tb_stock_onhand WHERE tenant_id = 1 AND location_code <> '' AND stock_qty <> 0;
--   -- 0보다 크면 WMS를 false로 해제할 수 없다(409).
