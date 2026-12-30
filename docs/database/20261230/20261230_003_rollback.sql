-- 20261230_1600 Works 일괄 입력 설정 컬럼 제거 (중앙 DB, 오너 적용)
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

ALTER TABLE public.tb_groupware_works_column_dt DROP CONSTRAINT IF EXISTS ck_gw_works_column_bulk_edit;
ALTER TABLE public.tb_groupware_works_column_dt DROP COLUMN IF EXISTS bulk_edit_yn;

COMMIT;
