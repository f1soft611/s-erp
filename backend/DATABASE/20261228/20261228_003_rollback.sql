-- [롤백] 공유일정 알림 조합 추가. SCHEDULE_SHARED 알림을 먼저 삭제해야 이전 제약을 복원할 수 있다.
BEGIN;

DELETE FROM public.tb_notification
WHERE event_type = 'SCHEDULE_SHARED';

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
    );

COMMIT;
