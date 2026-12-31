-- 20261231_2100 할 일 알림 롤백. 알림 설정과 받은 할 일 알림은 사라진다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

DELETE FROM public.tb_notification WHERE event_type = 'TODO_REMINDER';
ALTER TABLE IF EXISTS public.tb_notification
    DROP CONSTRAINT IF EXISTS chk_notification_event_source;
ALTER TABLE IF EXISTS public.tb_notification
    ADD CONSTRAINT chk_notification_event_source
    CHECK (
        (event_type = 'APPROVAL_COMMENT_MENTION' AND source_type = 'APPROVAL_COMMENT')
        OR (event_type = 'DIRECT_MESSAGE_RECEIVED' AND source_type = 'DIRECT_MESSAGE')
        OR (event_type = 'APPROVAL_WORKFLOW' AND source_type = 'APPROVAL_STATUS_EVENT')
        OR (event_type = 'WORKSPACE_COMMENT_MENTION' AND source_type = 'WORKSPACE_COMMENT')
        OR (event_type = 'SALES_COMMENT_MENTION' AND source_type = 'SALES_COMMENT')
        OR (event_type = 'SCHEDULE_SHARED' AND source_type = 'SCHEDULE')
        OR (event_type = 'WORKS_ROW_CHANGED' AND source_type = 'WORKS_EVENT')
    );

DROP TABLE public.tb_groupware_todo_remind_dt;
DROP INDEX public.ix_gw_todo_remind;
ALTER TABLE public.tb_groupware_todo_hd
    DROP CONSTRAINT ck_gw_todo_remind,
    DROP CONSTRAINT ck_gw_todo_remind_time,
    DROP COLUMN remind_type,
    DROP COLUMN remind_time,
    DROP COLUMN remind_at;
COMMIT;
