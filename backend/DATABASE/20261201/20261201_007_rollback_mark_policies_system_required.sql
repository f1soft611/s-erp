-- [롤백] 20261201_007 정책 시스템 필수 표시 되돌리기
-- 소수점 8개와 STATEMENT_ISSUE_MODE를 'N'으로, 소수점 8개는 platform_only_at='Y'로 복원하고 ck_system_policy_builtin을 재생성한다.
BEGIN;

UPDATE public.tb_system_policy
SET system_policy_at = 'N',
    updated_at = CURRENT_TIMESTAMP
WHERE (policy_code LIKE 'GRID\_DECIMAL\_%' OR policy_code = 'STATEMENT_ISSUE_MODE')
  AND system_policy_at <> 'N';

UPDATE public.tb_system_policy
SET platform_only_at = 'Y',
    updated_at = CURRENT_TIMESTAMP
WHERE policy_code LIKE 'GRID\_DECIMAL\_%'
  AND platform_only_at <> 'Y';

ALTER TABLE public.tb_system_policy DROP CONSTRAINT IF EXISTS ck_system_policy_builtin;
ALTER TABLE public.tb_system_policy
    ADD CONSTRAINT ck_system_policy_builtin CHECK (
        ((policy_code)::text = ANY (ARRAY['DELIVERY_PLAN_MODE'::varchar, 'OVER_DELIVERY_POLICY'::varchar]::text[]))
        = (system_policy_at = 'Y'));

COMMIT;
