-- [적용 전] 2026-12-01 시스템 보호 규칙: 소수점 관리 정책 8개를 PLATFORM_ADMIN 전용으로 표시
-- 근거: docs/spec/20261201/20261201_001_시스템보호규칙_상세사양서.md 8절
-- 읽기 전용 MCP 확인(2026-12-01): GRID_DECIMAL_* 8개 정책(분류 소수점 관리)이 system_policy_at='N'으로 존재. 대상 DB는 s-erp_central.
-- 20261201_002(platform_only_at 컬럼 추가)를 먼저 적용해야 한다.
-- version, value_json, system_policy_at은 바꾸지 않고 tb_system_policy_history에도 기록하지 않는다(값 변경이 아닌 분류 표시).
BEGIN;

DO $guard$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'tb_system_policy'
                     AND column_name = 'platform_only_at') THEN
        RAISE EXCEPTION 'tb_system_policy.platform_only_at 컬럼이 없습니다. 20261201_002_add_platform_only_flags.sql을 먼저 적용하세요.';
    END IF;
END
$guard$;

DO $mark$
DECLARE
    v_codes TEXT[] := ARRAY[
        'GRID_DECIMAL_COMMON', 'GRID_DECIMAL_GROUPWARE', 'GRID_DECIMAL_HR', 'GRID_DECIMAL_MATERIALS',
        'GRID_DECIMAL_PRODUCTION', 'GRID_DECIMAL_QUALITY', 'GRID_DECIMAL_SALES', 'GRID_DECIMAL_SETTINGS'];
    v_tenant RECORD;
    v_updated BIGINT;
    v_tenants BIGINT;
BEGIN
    -- 테넌트마다 8개가 모두 있는지 확인한다. 부족해도 중단하지 않고 알린다.
    FOR v_tenant IN
        SELECT tenant_id, COUNT(DISTINCT policy_code) AS found
        FROM public.tb_system_policy
        WHERE policy_code = ANY (v_codes)
        GROUP BY tenant_id
        HAVING COUNT(DISTINCT policy_code) < array_length(v_codes, 1)
    LOOP
        RAISE NOTICE 'tenant_id=% 에는 소수점 관리 정책이 %/% 개만 있습니다. 존재하는 행만 갱신합니다.',
            v_tenant.tenant_id, v_tenant.found, array_length(v_codes, 1);
    END LOOP;

    UPDATE public.tb_system_policy
    SET platform_only_at = 'Y',
        updated_at = CURRENT_TIMESTAMP
    WHERE policy_code IN (
        'GRID_DECIMAL_COMMON', 'GRID_DECIMAL_GROUPWARE', 'GRID_DECIMAL_HR', 'GRID_DECIMAL_MATERIALS',
        'GRID_DECIMAL_PRODUCTION', 'GRID_DECIMAL_QUALITY', 'GRID_DECIMAL_SALES', 'GRID_DECIMAL_SETTINGS');
    GET DIAGNOSTICS v_updated = ROW_COUNT;

    SELECT COUNT(DISTINCT tenant_id) INTO v_tenants
    FROM public.tb_system_policy
    WHERE policy_code = ANY (v_codes);

    RAISE NOTICE '소수점 관리 정책 PLATFORM_ADMIN 전용 표시: % 행 갱신, 대상 테넌트 % 개', v_updated, v_tenants;
END
$mark$;

COMMIT;
