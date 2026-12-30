ALTER TABLE public.tb_groupware_todo_hd
    ADD COLUMN schedule_yn CHAR(1) NOT NULL DEFAULT 'N',
    ADD CONSTRAINT ck_gw_todo_schedule CHECK (schedule_yn IN ('Y', 'N'));
COMMENT ON COLUMN public.tb_groupware_todo_hd.schedule_yn IS '내 일정 달력 표시 여부';
