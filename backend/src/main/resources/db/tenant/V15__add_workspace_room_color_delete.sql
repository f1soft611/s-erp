ALTER TABLE public.tb_groupware_workspace_room
    ADD COLUMN room_color VARCHAR(7),
    ADD COLUMN deleted_yn CHAR(1) NOT NULL DEFAULT 'N',
    ADD CONSTRAINT ck_gw_workspace_room_deleted CHECK (deleted_yn IN ('Y', 'N'));
COMMENT ON COLUMN public.tb_groupware_workspace_room.room_color IS '방 색상(#rrggbb). NULL이면 기본';
COMMENT ON COLUMN public.tb_groupware_workspace_room.deleted_yn IS '방 삭제(숨김) 여부';
