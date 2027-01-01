-- 20270101_1700 롤백: 읽음 기록을 모두 버린다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

DROP TABLE IF EXISTS public.tb_groupware_workspace_post_view_dt;

COMMIT;
