-- 2026-11-30 협업공간 댓글 멘션 알림 이벤트 허용 (docs/spec/20261130/20261130_010 1절)
-- 적용 전 MCP로 chk_notification_event_source 정의를 확인한다.
BEGIN;
ALTER TABLE public.tb_notification DROP CONSTRAINT chk_notification_event_source;
ALTER TABLE public.tb_notification ADD CONSTRAINT chk_notification_event_source CHECK (
    (event_type = 'APPROVAL_COMMENT_MENTION' AND source_type = 'APPROVAL_COMMENT')
    OR (event_type = 'DIRECT_MESSAGE_RECEIVED' AND source_type = 'DIRECT_MESSAGE')
    OR (event_type = 'APPROVAL_WORKFLOW' AND source_type = 'APPROVAL_STATUS_EVENT')
    OR (event_type = 'WORKSPACE_COMMENT_MENTION' AND source_type = 'WORKSPACE_COMMENT')
);
COMMIT;
