-- Works 업무 표 컬럼의 일괄 입력 설정
ALTER TABLE public.tb_groupware_works_column_dt
    ADD COLUMN bulk_edit_yn CHAR(1) NOT NULL DEFAULT 'N';
ALTER TABLE public.tb_groupware_works_column_dt
    ADD CONSTRAINT ck_gw_works_column_bulk_edit CHECK (bulk_edit_yn IN ('Y', 'N'));
COMMENT ON COLUMN public.tb_groupware_works_column_dt.bulk_edit_yn IS '일괄 입력 사용';
