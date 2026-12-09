-- 20261209_1000 재고관리 소수점 정책(GRID_DECIMAL_STOCK) 시드 (s-erp_central)
-- 목적: 재고관리 모듈(STOCK)의 소수점 정책을 만든다. 수량 최대 6자리, 소수점은 값이 있을 때만 표시(AUTO), 반올림 HALF_UP.
-- 연계로 들어오는 재고는 업무 값 그대로 기록하고(엔진 무반올림), 이 정책은 재고 화면 표시와 직접 등록(기초재고)에 쓰인다.
-- 대상: tb_system_policy(행 추가만). 스키마 변경 없음. 사용 중인 STOCK 모듈이 있는 테넌트마다 1행.
-- 영향 범위: 재고 4개 화면(현황·기초재고 등록/현황·마감)의 소수점 표시와 기초재고 서버 검증이 MATERIALS가 아니라 이 정책을 읽는다.
-- 선행: 20261208_1830 재고관리 모듈 이관(tb_module에 STOCK), 20261201_007(소수점 정책 시스템 필수 표시).
-- 재실행 안전: 이미 있는 테넌트는 건너뛴다(기존 값을 덮어쓰지 않는다).
-- rollback: db/migrations/20261209_1000_seed_grid_decimal_stock_policy_rollback.sql
BEGIN;

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION 's-erp_central 전용 스크립트입니다: %', current_database();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM tb_module WHERE use_at = 'Y' AND upper(module_code) = 'STOCK') THEN
        RAISE EXCEPTION '사용 중인 STOCK 모듈이 없습니다. 20261208_1830 이관을 먼저 적용하세요.';
    END IF;
END
$guard$;

INSERT INTO tb_system_policy (
    tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type,
    value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at, platform_only_at
)
SELECT m.tenant_id,
       'GRID_DECIMAL_STOCK',
       '재고관리 소수점 자릿수',
       '소수점 관리',
       '재고관리 모듈 그리드의 수량 기본 소수점 자릿수입니다. 다른 모듈에서 연계돼 들어오는 재고는 이 값과 무관하게 업무에서 계산된 값이 그대로 기록되며, 이 값은 재고 화면의 표시와 직접 등록(기초재고)에 쓰입니다. 구매자재·영업관리·생산관리 수량 자릿수보다 작게 저장할 수 없습니다.',
       'NUMBER',
       '{"number":{"places":6,"rounding":"HALF_UP","trailingZeros":"AUTO"},"decimal":{"places":6,"rounding":"HALF_UP","trailingZeros":"AUTO"},"currency":{"places":6,"rounding":"HALF_UP","trailingZeros":"AUTO"}}'::jsonb,
       '[]'::jsonb,
       0, 6, '자리', 1, 'Y', 'N'
FROM tb_module m
WHERE m.use_at = 'Y'
  AND upper(m.module_code) = 'STOCK'
  AND NOT EXISTS (
    SELECT 1 FROM tb_system_policy p
    WHERE p.tenant_id = m.tenant_id AND p.policy_code = 'GRID_DECIMAL_STOCK'
);

DO $postcheck$
DECLARE
    v_modules integer;
    v_policies integer;
BEGIN
    SELECT count(DISTINCT tenant_id) INTO v_modules FROM tb_module WHERE use_at = 'Y' AND upper(module_code) = 'STOCK';
    SELECT count(*) INTO v_policies FROM tb_system_policy WHERE policy_code = 'GRID_DECIMAL_STOCK';
    IF v_policies < v_modules THEN
        RAISE EXCEPTION 'GRID_DECIMAL_STOCK 시드 결과가 부족합니다: 모듈 테넌트 %, 정책 %', v_modules, v_policies;
    END IF;
    RAISE NOTICE 'GRID_DECIMAL_STOCK: 테넌트 % / 정책 % 행', v_modules, v_policies;
END
$postcheck$;

COMMIT;
