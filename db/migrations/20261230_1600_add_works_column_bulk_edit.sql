-- 20261230_1600 Works 업무 표 컬럼에 일괄 입력 설정 추가 (중앙 DB, 오너 적용)
-- 대상: tb_groupware_works_column_dt.bulk_edit_yn (신규 컬럼, 기본 'N')
-- 영향 범위: 업무 표 컬럼 조회·저장. 이 스크립트 없이 새 백엔드를 띄우면 업무 표 조회가 실패한다.
-- 선행: 20261230_1400_create_works_tables.sql
-- rollback: db/migrations/20261230_1600_add_works_column_bulk_edit_rollback.sql
-- tenant: V5__add_works_column_bulk_edit.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

ALTER TABLE public.tb_groupware_works_column_dt
    ADD COLUMN bulk_edit_yn CHAR(1) NOT NULL DEFAULT 'N';
ALTER TABLE public.tb_groupware_works_column_dt
    ADD CONSTRAINT ck_gw_works_column_bulk_edit CHECK (bulk_edit_yn IN ('Y', 'N'));
COMMENT ON COLUMN public.tb_groupware_works_column_dt.bulk_edit_yn IS '일괄 입력 사용';

COMMIT;
