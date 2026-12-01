-- [롤백] 20261201_006 tb_menu.platform_only_at 컬럼·제약 제거
-- 모듈관리 외 메뉴가 'Y'이면 값이 조용히 사라지므로 중단한다. 먼저 해당 값을 확인·정리한 뒤 실행한다.
BEGIN;

DO $guard$
DECLARE
    v_cnt BIGINT;
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'tb_menu' AND column_name = 'platform_only_at') THEN
        EXECUTE 'SELECT COUNT(*) FROM public.tb_menu WHERE platform_only_at = ''Y'' AND menu_url <> ''/settings/system/modules'''
            INTO v_cnt;
        IF v_cnt > 0 THEN
            RAISE EXCEPTION '모듈관리 외 platform_only_at=''Y'' 메뉴가 % 건 있어 롤백을 중단합니다.', v_cnt;
        END IF;
    END IF;
END
$guard$;

ALTER TABLE public.tb_menu DROP CONSTRAINT IF EXISTS ck_menu_platform_only_at;
ALTER TABLE public.tb_menu DROP COLUMN IF EXISTS platform_only_at;

COMMIT;
