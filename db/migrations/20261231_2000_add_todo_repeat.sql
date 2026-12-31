-- 20261231_2000 할 일 반복 컬럼 (중앙 DB, 오너 적용)
-- 목적: 반복 할 일의 주기와 매월 기준일 저장
-- 설계: docs/spec/20261231/20261231_007_담당업무_반복할일_상세사양서.md
-- 대상: tb_groupware_todo_hd.repeat_type, repeat_day (신규 컬럼, NULL 허용)
-- 영향 범위: 기존 행은 NULL(반복 안 함). 적용 전에 새 백엔드를 띄우면 할 일 조회·저장이 실패한다.
-- 선행 스크립트: db/migrations/20261230_2100_add_todo_show_schedule.sql
-- rollback: db/migrations/20261231_2000_add_todo_repeat_rollback.sql
-- tenant: V12__add_todo_repeat.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

ALTER TABLE public.tb_groupware_todo_hd
    ADD COLUMN repeat_type VARCHAR(10),
    ADD COLUMN repeat_day SMALLINT,
    ADD CONSTRAINT ck_gw_todo_repeat CHECK (repeat_type IN ('DAILY', 'WEEKDAY', 'WEEKLY', 'MONTHLY')),
    ADD CONSTRAINT ck_gw_todo_repeat_day CHECK (repeat_day BETWEEN 1 AND 31);
COMMENT ON COLUMN public.tb_groupware_todo_hd.repeat_type IS '반복 주기(NULL은 반복 안 함)';
COMMENT ON COLUMN public.tb_groupware_todo_hd.repeat_day IS '매월 반복의 기준일';
COMMIT;
