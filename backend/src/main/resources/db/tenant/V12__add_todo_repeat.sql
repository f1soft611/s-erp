-- 할 일 반복 컬럼 (중앙 db/migrations/20261231_2000 과 같은 내용)
ALTER TABLE public.tb_groupware_todo_hd
    ADD COLUMN repeat_type VARCHAR(10),
    ADD COLUMN repeat_day SMALLINT,
    ADD CONSTRAINT ck_gw_todo_repeat CHECK (repeat_type IN ('DAILY', 'WEEKDAY', 'WEEKLY', 'MONTHLY')),
    ADD CONSTRAINT ck_gw_todo_repeat_day CHECK (repeat_day BETWEEN 1 AND 31);
COMMENT ON COLUMN public.tb_groupware_todo_hd.repeat_type IS '반복 주기(NULL은 반복 안 함)';
COMMENT ON COLUMN public.tb_groupware_todo_hd.repeat_day IS '매월 반복의 기준일';
