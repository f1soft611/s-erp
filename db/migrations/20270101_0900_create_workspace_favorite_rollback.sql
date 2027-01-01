-- 20270101_0900_create_workspace_favorite 롤백: 저장한 관심 설정이 사라진다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

DROP TABLE IF EXISTS public.tb_groupware_workspace_favorite_dt;

COMMIT;
