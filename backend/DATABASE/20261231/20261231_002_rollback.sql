-- 20261231_2000 할 일 반복 컬럼 롤백. 저장한 반복 설정은 사라진다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

ALTER TABLE public.tb_groupware_todo_hd
    DROP CONSTRAINT ck_gw_todo_repeat,
    DROP CONSTRAINT ck_gw_todo_repeat_day,
    DROP COLUMN repeat_type,
    DROP COLUMN repeat_day;
COMMIT;
