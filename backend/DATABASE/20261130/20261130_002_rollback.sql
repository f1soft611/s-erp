-- 롤백: 협업공간 알림이 있으면 중단한다. 먼저 해당 알림 처리 방침을 승인받는다.
BEGIN;
DO $g$ BEGIN
  IF EXISTS (SELECT 1 FROM public.tb_notification WHERE event_type = 'WORKSPACE_COMMENT_MENTION') THEN
    RAISE EXCEPTION 'Workspace notifications exist; review before rollback.';
  END IF;
END $g$;
ALTER TABLE public.tb_notification DROP CONSTRAINT chk_notification_event_source;
ALTER TABLE public.tb_notification ADD CONSTRAINT chk_notification_event_source CHECK (
    (event_type = 'APPROVAL_COMMENT_MENTION' AND source_type = 'APPROVAL_COMMENT')
    OR (event_type = 'DIRECT_MESSAGE_RECEIVED' AND source_type = 'DIRECT_MESSAGE')
    OR (event_type = 'APPROVAL_WORKFLOW' AND source_type = 'APPROVAL_STATUS_EVENT')
);
COMMIT;
