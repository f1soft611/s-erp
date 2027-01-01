-- 20270101_1000 Works 방 색상·삭제 컬럼 추가 (중앙 DB, 오너 적용)
-- 대상: tb_groupware_workspace_room (컬럼 2개 추가, 기존 행은 색 없음·미삭제)
-- rollback: db/migrations/20270101_1000_add_workspace_room_color_delete_rollback.sql
-- tenant: V15__add_workspace_room_color_delete.sql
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
    ADD COLUMN room_color VARCHAR(7),
    ADD COLUMN deleted_yn CHAR(1) NOT NULL DEFAULT 'N',
    ADD CONSTRAINT ck_gw_workspace_room_deleted CHECK (deleted_yn IN ('Y', 'N'));
COMMENT ON COLUMN public.tb_groupware_workspace_room.room_color IS '방 색상(#rrggbb). NULL이면 기본';
COMMENT ON COLUMN public.tb_groupware_workspace_room.deleted_yn IS '방 삭제(숨김) 여부';

COMMIT;
