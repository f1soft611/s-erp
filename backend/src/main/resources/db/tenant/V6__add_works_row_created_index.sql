-- Works 업무 표 행의 작성일 조회 인덱스
CREATE INDEX idx_gw_works_row_created
    ON public.tb_groupware_works_row_dt (tenant_id, app_id, created_at)
    WHERE deleted_yn = 'N';
