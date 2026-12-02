-- [적용 전] 2026-12-01 환경설정 메뉴별 권한 전환: 소수점 관리 8개 + 영업관리 3개 정책을 시스템 필수로 표시
-- 근거: docs/spec/20261201/20261201_008_환경설정_메뉴권한전환_상세사양서.md 5절
-- 읽기 전용 MCP 확인(2026-12-01): system_policy_at='Y'는 DELIVERY_PLAN_MODE, OVER_DELIVERY_POLICY 2건뿐이며
--   ck_system_policy_builtin 제약이 이 두 코드만 'Y'를 허용한다. 소수점 8개는 platform_only_at='Y', system_policy_at='N'.
-- 20261201_002, 20261201_004 적용 후 실행한다. version, value_json은 바꾸지 않고 이력 테이블에도 기록하지 않는다.
BEGIN;

DO $guard$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'tb_system_policy'
                     AND column_name = 'platform_only_at') THEN
        RAISE EXCEPTION 'tb_system_policy.platform_only_at 컬럼이 없습니다. 20261201_002를 먼저 적용하세요.';
    END IF;
END
$guard$;

ALTER TABLE public.tb_system_policy DROP CONSTRAINT IF EXISTS ck_system_policy_builtin;

DO $mark$
DECLARE
    v_updated BIGINT;
BEGIN
    UPDATE public.tb_system_policy
    SET system_policy_at = 'Y',
        updated_at = CURRENT_TIMESTAMP
    WHERE policy_code IN (
        'GRID_DECIMAL_COMMON', 'GRID_DECIMAL_GROUPWARE', 'GRID_DECIMAL_HR', 'GRID_DECIMAL_MATERIALS',
        'GRID_DECIMAL_PRODUCTION', 'GRID_DECIMAL_QUALITY', 'GRID_DECIMAL_SALES', 'GRID_DECIMAL_SETTINGS',
        'DELIVERY_PLAN_MODE', 'OVER_DELIVERY_POLICY', 'STATEMENT_ISSUE_MODE')
      AND system_policy_at <> 'Y';
    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RAISE NOTICE '시스템 필수 표시: % 행 갱신', v_updated;

    UPDATE public.tb_system_policy
    SET platform_only_at = 'N',
        updated_at = CURRENT_TIMESTAMP
    WHERE policy_code LIKE 'GRID\_DECIMAL\_%'
      AND platform_only_at <> 'N';
    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RAISE NOTICE '소수점 정책 플랫폼 전용 해제: % 행 갱신', v_updated;
END
$mark$;

COMMIT;
