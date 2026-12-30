-- 20261230_1700 Works 업무 표 행의 작성일 조회 인덱스 (중앙 DB, 오너 적용)
-- 대상: tb_groupware_works_row_dt (tenant_id, app_id, created_at) 부분 인덱스
-- 영향 범위: 조회 속도만. 데이터 변경 없음. 적용 전에도 화면은 동작한다.
-- rollback: db/migrations/20261230_1700_add_works_row_created_index_rollback.sql
-- tenant: V6__add_works_row_created_index.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

CREATE INDEX idx_gw_works_row_created
    ON public.tb_groupware_works_row_dt (tenant_id, app_id, created_at)
    WHERE deleted_yn = 'N';

COMMIT;
