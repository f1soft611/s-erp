-- [롤백] 20261202_003 영업 댓글 멘션 알림 조합 추가
-- SALES_COMMENT_MENTION 알림은 일회성 알림이므로 먼저 삭제한 뒤 이전 정의(4종 조합)를 복원한다(남아 있으면 ADD CONSTRAINT 가 실패한다).
BEGIN;

DELETE FROM public.tb_notification
WHERE event_type = 'SALES_COMMENT_MENTION';

ALTER TABLE public.tb_notification
    DROP CONSTRAINT IF EXISTS chk_notification_event_source;

ALTER TABLE public.tb_notification
    ADD CONSTRAINT chk_notification_event_source
    CHECK (
        (event_type = 'APPROVAL_COMMENT_MENTION' AND source_type = 'APPROVAL_COMMENT')
        OR (event_type = 'DIRECT_MESSAGE_RECEIVED' AND source_type = 'DIRECT_MESSAGE')
        OR (event_type = 'APPROVAL_WORKFLOW' AND source_type = 'APPROVAL_STATUS_EVENT')
        OR (event_type = 'WORKSPACE_COMMENT_MENTION' AND source_type = 'WORKSPACE_COMMENT')
    );

COMMIT;
