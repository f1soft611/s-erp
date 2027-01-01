-- 20270101_1100_add_workspace_room_fields 롤백: 항목 설정·항목 값이 사라지고, 삭제했던 글이 다시 보인다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

ALTER TABLE public.tb_groupware_workspace_post
    DROP CONSTRAINT IF EXISTS ck_gw_workspace_post_values,
    DROP CONSTRAINT IF EXISTS ck_gw_workspace_post_deleted,
    DROP COLUMN IF EXISTS values_json,
    DROP COLUMN IF EXISTS deleted_yn;
ALTER TABLE public.tb_groupware_workspace_room
    DROP COLUMN IF EXISTS assignee_field_id,
    DROP COLUMN IF EXISTS start_field_id,
    DROP COLUMN IF EXISTS end_field_id,
    DROP COLUMN IF EXISTS progress_field_id;
DROP TABLE IF EXISTS public.tb_groupware_workspace_field_dt;

COMMIT;
