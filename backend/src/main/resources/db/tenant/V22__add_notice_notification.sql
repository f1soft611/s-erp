-- 공지사항 전체 알림 (중앙 20270101_1800 과 같은 변경)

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
        OR (event_type = 'NOTICE_POSTED' AND source_type = 'NOTICE')
    );
