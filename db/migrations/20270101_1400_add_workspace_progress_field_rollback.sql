-- 20270101_1400_add_workspace_progress_field 롤백: 진행률 항목은 숫자 항목으로 되돌린다(값은 그대로).
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

UPDATE public.tb_groupware_workspace_field_dt SET field_type = 'NUMBER' WHERE field_type = 'PROGRESS';
ALTER TABLE public.tb_groupware_workspace_field_dt
    DROP CONSTRAINT ck_gw_workspace_field_type;
ALTER TABLE public.tb_groupware_workspace_field_dt
    ADD CONSTRAINT ck_gw_workspace_field_type
    CHECK (field_type IN ('TEXT', 'NUMBER', 'DATE', 'SELECT', 'USER', 'DEPARTMENT'));

COMMIT;
