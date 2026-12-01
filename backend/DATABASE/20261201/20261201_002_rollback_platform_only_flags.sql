-- [롤백] 20261201_002 platform_only_at 컬럼·제약 제거
-- platform_only_at='Y'인 행이 하나라도 있으면 데이터가 조용히 사라지므로 중단한다.
-- 먼저 20261201_004 롤백(정책 'N' 복원)과 모듈·권한 값 정리를 확인한 뒤 실행한다.
BEGIN;

DO $guard$
DECLARE
    v_cnt BIGINT := 0;
    v_part BIGINT;
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'tb_module' AND column_name = 'platform_only_at') THEN
        EXECUTE 'SELECT COUNT(*) FROM public.tb_module WHERE platform_only_at = ''Y''' INTO v_part;
        v_cnt := v_cnt + v_part;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'tb_permission' AND column_name = 'platform_only_at') THEN
        EXECUTE 'SELECT COUNT(*) FROM public.tb_permission WHERE platform_only_at = ''Y''' INTO v_part;
        v_cnt := v_cnt + v_part;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'tb_system_policy' AND column_name = 'platform_only_at') THEN
        EXECUTE 'SELECT COUNT(*) FROM public.tb_system_policy WHERE platform_only_at = ''Y''' INTO v_part;
        v_cnt := v_cnt + v_part;
    END IF;
    IF v_cnt > 0 THEN
        RAISE EXCEPTION 'platform_only_at=''Y'' 행이 % 건 있어 롤백을 중단합니다. 값을 확인·정리한 뒤 다시 실행하세요.', v_cnt;
    END IF;
END
$guard$;

ALTER TABLE public.tb_module DROP CONSTRAINT IF EXISTS ck_module_platform_only_at;
ALTER TABLE public.tb_permission DROP CONSTRAINT IF EXISTS ck_permission_platform_only_at;
ALTER TABLE public.tb_system_policy DROP CONSTRAINT IF EXISTS ck_system_policy_platform_only_at;

ALTER TABLE public.tb_module DROP COLUMN IF EXISTS platform_only_at;
ALTER TABLE public.tb_permission DROP COLUMN IF EXISTS platform_only_at;
ALTER TABLE public.tb_system_policy DROP COLUMN IF EXISTS platform_only_at;

COMMIT;
