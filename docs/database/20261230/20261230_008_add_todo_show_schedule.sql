-- 20261230_2100 할 일 '일정에 표시' 컬럼 (중앙 DB, 오너 적용)
-- 목적: 할 일마다 내 일정 달력 표시 여부를 저장
-- 설계: docs/spec/20261230/20261230_011_담당업무_할일위젯_상세사양서.md
-- 대상: tb_groupware_todo_hd.schedule_yn (신규 컬럼, 기본 'N')
-- 영향 범위: 기존 행은 'N'. 적용 전에 새 백엔드를 띄우면 할 일 조회·저장이 실패한다.
-- 선행 스크립트: db/migrations/20261230_2000_create_todo_tables.sql
-- rollback: db/migrations/20261230_2100_add_todo_show_schedule_rollback.sql
-- tenant: V10__add_todo_show_schedule.sql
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
    ADD COLUMN schedule_yn CHAR(1) NOT NULL DEFAULT 'N',
    ADD CONSTRAINT ck_gw_todo_schedule CHECK (schedule_yn IN ('Y', 'N'));
COMMENT ON COLUMN public.tb_groupware_todo_hd.schedule_yn IS '내 일정 달력 표시 여부';
COMMIT;
