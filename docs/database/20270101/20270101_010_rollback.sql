-- 20270101_1800_add_notice_notification 롤백: 공지 알림(과 그 푸시 발송 기록)이 삭제된다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

DELETE FROM public.tb_notification WHERE source_type = 'NOTICE';
ALTER TABLE public.tb_notification
    DROP CONSTRAINT IF EXISTS chk_notification_event_source;
ALTER TABLE public.tb_notification
    ADD CONSTRAINT chk_notification_event_source
    CHECK (
        (event_type = 'APPROVAL_COMMENT_MENTION' AND source_type = 'APPROVAL_COMMENT')
        OR (event_type = 'DIRECT_MESSAGE_RECEIVED' AND source_type = 'DIRECT_MESSAGE')
        OR (event_type = 'APPROVAL_WORKFLOW' AND source_type = 'APPROVAL_STATUS_EVENT')
        OR (event_type = 'WORKSPACE_COMMENT_MENTION' AND source_type = 'WORKSPACE_COMMENT')
        OR (event_type = 'SALES_COMMENT_MENTION' AND source_type = 'SALES_COMMENT')
        OR (event_type = 'SCHEDULE_SHARED' AND source_type = 'SCHEDULE')
        OR (event_type = 'WORKS_ROW_CHANGED' AND source_type = 'WORKS_EVENT')
        OR (event_type = 'TODO_REMINDER' AND source_type = 'TODO_REMINDER')
        OR (event_type = 'WORKSPACE_POST_CHANGED' AND source_type = 'WORKSPACE_EVENT')
    );

COMMIT;
