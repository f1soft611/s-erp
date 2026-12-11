-- [롤백] 20261211_001 재고 정책 시드(WAREHOUSE_MANAGE_LOCATION, STOCK_CLOSING_TYPE) (s-erp_central)
-- 범위: 대상 테넌트에서 이 시드가 넣은 행(created_by IS NULL)만 지운다. 화면·API로 만든 행(created_by 있음)은 건드리지 않는다.
--   두 정책은 시스템 필수(system_policy_at='Y')라 화면·API로는 삭제할 수 없고, 이 스크립트가 유일한 제거 경로다.
-- 가드(하나라도 걸리면 아무것도 지우지 않고 중단):
--   WMS: 대상 테넌트에 Location이 지정된 현재고(tb_stock_onhand) 또는 수불 이력(tb_stock_ledger)이 있으면 중단.
--        정책이 사라지면 WMS가 꺼진 것(false)으로 읽혀 Location 재고가 관리 밖에 남는다.
--   마감: (1) 정책 행 생성 이후에 만들어진 재고마감 이력(tb_stock_closing)이 있으면 중단(이 정책으로 지정한 마감).
--         (2) 현재 값이 "month"가 아니면 중단(삭제하면 기본값 month로 바뀌어 마감 기준이 조용히 달라진다).
--         시드 이전부터 있던 마감 이력(2026-12-11 확인 4행, 최신 RELEASE)은 정책 없이 기본 month로 만들어졌으므로 가드에서 제외한다.
-- 남는 것: tb_system_policy_history의 두 코드 이력(화면에서 값을 바꿨다면). 정책 테이블을 FK로 참조하지 않아 그대로 남는다.
-- 코드 영향: 행이 없으면 isWarehouseLocationEnabled=false, getStockClosingType=month(시드 이전 동작).
BEGIN;
SET LOCAL lock_timeout = '5s';

-- ===== 대상 테넌트 (시드와 같게) =====
CREATE TEMP TABLE seed_target_tenant ON COMMIT DROP AS
SELECT unnest(ARRAY[1]::bigint[]) AS tenant_id;
-- =====================================

DO $preflight$
DECLARE
    r record;
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '대상 DB가 s-erp_central이 아닙니다: %', current_database();
    END IF;

    -- 정책 행을 잠가 롤백 중 값 변경과 겹치지 않게 한다.
    PERFORM 1 FROM tb_system_policy p JOIN seed_target_tenant s ON s.tenant_id = p.tenant_id
    WHERE p.policy_code IN ('WAREHOUSE_MANAGE_LOCATION', 'STOCK_CLOSING_TYPE') AND p.created_by IS NULL
    FOR UPDATE OF p;

    FOR r IN
        SELECT p.tenant_id FROM tb_system_policy p JOIN seed_target_tenant s ON s.tenant_id = p.tenant_id
        WHERE p.policy_code = 'WAREHOUSE_MANAGE_LOCATION' AND p.created_by IS NULL
    LOOP
        IF EXISTS (SELECT 1 FROM tb_stock_onhand o WHERE o.tenant_id = r.tenant_id AND o.location_code <> '')
           OR EXISTS (SELECT 1 FROM tb_stock_ledger l WHERE l.tenant_id = r.tenant_id AND l.location_code <> '') THEN
            RAISE EXCEPTION '테넌트 %에 Location이 지정된 재고(현재고 또는 수불 이력)가 있어 WMS 정책을 지울 수 없습니다.', r.tenant_id;
        END IF;
    END LOOP;

    FOR r IN
        SELECT p.tenant_id, p.created_at, p.value_json #>> '{}' AS closing_type
        FROM tb_system_policy p JOIN seed_target_tenant s ON s.tenant_id = p.tenant_id
        WHERE p.policy_code = 'STOCK_CLOSING_TYPE' AND p.created_by IS NULL
    LOOP
        IF EXISTS (SELECT 1 FROM tb_stock_closing c WHERE c.tenant_id = r.tenant_id AND c.created_at >= r.created_at) THEN
            RAISE EXCEPTION '테넌트 %에 정책 적용 이후의 재고마감 이력이 있어 마감 기준 정책을 지울 수 없습니다.', r.tenant_id;
        END IF;
        IF r.closing_type IS DISTINCT FROM 'month' THEN
            RAISE EXCEPTION '테넌트 % 마감 기준이 %입니다. 화면에서 month로 되돌린 뒤 롤백하세요(삭제하면 기본 month로 바뀝니다).',
                r.tenant_id, r.closing_type;
        END IF;
    END LOOP;
END
$preflight$;

DELETE FROM tb_system_policy p
USING seed_target_tenant s
WHERE p.tenant_id = s.tenant_id
  AND p.policy_code IN ('WAREHOUSE_MANAGE_LOCATION', 'STOCK_CLOSING_TYPE')
  AND p.created_by IS NULL;

COMMIT;

-- 롤백 후 확인(읽기 전용)
-- SELECT tenant_id, policy_code, (created_by IS NULL) AS seeded FROM tb_system_policy
--  WHERE policy_code IN ('WAREHOUSE_MANAGE_LOCATION', 'STOCK_CLOSING_TYPE');   -- 기대: 0행(화면에서 만든 행이 없다면)
