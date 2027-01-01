-- 20270101_1400 Works 방 항목 종류에 진행률(PROGRESS) 추가 (중앙 DB, 오너 적용)
-- 대상: tb_groupware_workspace_field_dt 제약. 데이터 변경 없음. 숫자 항목은 그대로다.
-- 선행: 20270101_1100
-- rollback: db/migrations/20270101_1400_add_workspace_progress_field_rollback.sql
-- tenant: V18__add_workspace_progress_field.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

ALTER TABLE public.tb_groupware_workspace_field_dt
    DROP CONSTRAINT ck_gw_workspace_field_type;
ALTER TABLE public.tb_groupware_workspace_field_dt
    ADD CONSTRAINT ck_gw_workspace_field_type
    CHECK (field_type IN ('TEXT', 'NUMBER', 'PROGRESS', 'DATE', 'SELECT', 'USER', 'DEPARTMENT'));

COMMIT;
