-- 20270101_1000_add_workspace_room_color_delete 롤백: 저장한 방 색상이 사라지고, 삭제했던 방이 다시 보인다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

ALTER TABLE public.tb_groupware_workspace_room
    DROP CONSTRAINT IF EXISTS ck_gw_workspace_room_deleted,
    DROP COLUMN IF EXISTS room_color,
    DROP COLUMN IF EXISTS deleted_yn;

COMMIT;
