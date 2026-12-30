-- 롤백: 20261230_1400_create_works_tables.sql (중앙 DB, 오너 적용). 저장한 업무 표 데이터가 모두 삭제된다.
-- tenant: 불필요 — 롤백 전용
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

DROP TABLE public.tb_groupware_works_row_dt;
DROP TABLE public.tb_groupware_works_member_dt;
DROP TABLE public.tb_groupware_works_group_dt;
DROP TABLE public.tb_groupware_works_column_dt;
DROP TABLE public.tb_groupware_works_app_hd;

COMMIT;
