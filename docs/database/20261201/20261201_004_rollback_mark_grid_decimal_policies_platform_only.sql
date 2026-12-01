-- [롤백] 20261201_004 소수점 관리 정책 8개의 platform_only_at을 'N'으로 복원
-- 컬럼이 이미 제거되었으면(20261201_002 롤백 후) 복원할 대상이 없으므로 중단한다.
BEGIN;

DO $guard$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'tb_system_policy'
                     AND column_name = 'platform_only_at') THEN
        RAISE EXCEPTION 'tb_system_policy.platform_only_at 컬럼이 없습니다. 복원할 대상이 없습니다.';
    END IF;
END
$guard$;

DO $restore$
DECLARE
    v_updated BIGINT;
BEGIN
    UPDATE public.tb_system_policy
    SET platform_only_at = 'N',
        updated_at = CURRENT_TIMESTAMP
    WHERE policy_code IN (
        'GRID_DECIMAL_COMMON', 'GRID_DECIMAL_GROUPWARE', 'GRID_DECIMAL_HR', 'GRID_DECIMAL_MATERIALS',
        'GRID_DECIMAL_PRODUCTION', 'GRID_DECIMAL_QUALITY', 'GRID_DECIMAL_SALES', 'GRID_DECIMAL_SETTINGS');
    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RAISE NOTICE '소수점 관리 정책 platform_only_at 복원: % 행', v_updated;
END
$restore$;

COMMIT;
