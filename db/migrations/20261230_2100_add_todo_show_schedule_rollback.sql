-- 20261230_2100 롤백: 표시 여부 값이 사라진다. 새 백엔드를 내린 뒤 실행한다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

ALTER TABLE public.tb_groupware_todo_hd DROP COLUMN schedule_yn;
COMMIT;
