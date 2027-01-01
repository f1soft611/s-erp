-- 방 항목 종류에 진행률(PROGRESS) 추가
ALTER TABLE public.tb_groupware_workspace_field_dt
    DROP CONSTRAINT ck_gw_workspace_field_type;
ALTER TABLE public.tb_groupware_workspace_field_dt
    ADD CONSTRAINT ck_gw_workspace_field_type
    CHECK (field_type IN ('TEXT', 'NUMBER', 'PROGRESS', 'DATE', 'SELECT', 'USER', 'DEPARTMENT'));
