-- 20261228_1900 롤백: 업무일 테이블 삭제(저장한 업무일 데이터가 함께 사라진다)
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;
DROP TABLE IF EXISTS public.tb_workdate;
DROP TABLE IF EXISTS public.tb_week;
COMMIT;
