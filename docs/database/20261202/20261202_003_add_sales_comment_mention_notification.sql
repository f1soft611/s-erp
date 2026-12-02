-- [적용 전] 2026-12-02 영업 상세 공통댓글: 멘션 알림 조합 추가
-- 대상: public.tb_notification 의 chk_notification_event_source
-- 변경: 허용 (event_type, source_type) 조합 4종에 (SALES_COMMENT_MENTION, SALES_COMMENT) 을 추가한다(총 5종).
-- 읽기 전용 MCP 확인(2026-12-02): 기존 4종 조합은 APPROVAL_COMMENT_MENTION/APPROVAL_COMMENT, DIRECT_MESSAGE_RECEIVED/DIRECT_MESSAGE,
--   APPROVAL_WORKFLOW/APPROVAL_STATUS_EVENT, WORKSPACE_COMMENT_MENTION/WORKSPACE_COMMENT 이며 모두 유지한다.
-- 재실행 안전: DROP CONSTRAINT IF EXISTS 후 같은 이름으로 ADD CONSTRAINT 한다.
BEGIN;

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
