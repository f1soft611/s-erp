-- 20270101_1500_create_workspace_read 롤백: 읽음 시각만 사라진다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

DROP TABLE public.tb_groupware_workspace_read_dt;

COMMIT;
