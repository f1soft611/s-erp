-- [적용 전] 2026-12-28 공유일정 알림 조합 추가
-- 대상: public.tb_notification 의 chk_notification_event_source
-- 영향 범위: 허용 (event_type, source_type) 조합 5종에 (SCHEDULE_SHARED, SCHEDULE) 추가(총 6종). 데이터 변경 없음
-- 선행 스크립트: 20261228_001(일정 테이블). 롤백: _rollback 파일
-- 읽기 전용 MCP 확인(2026-12-28): 현재 정의는 아래 기존 5종이다. 재실행 안전.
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
        OR (event_type = 'SCHEDULE_SHARED' AND source_type = 'SCHEDULE')
    );

COMMIT;
