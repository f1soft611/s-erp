-- 20261230_1700 Works 작성일 인덱스 제거 (중앙 DB, 오너 적용)
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

DROP INDEX IF EXISTS public.idx_gw_works_row_created;

COMMIT;
