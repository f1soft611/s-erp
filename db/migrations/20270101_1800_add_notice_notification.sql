-- 20270101_1800 공지사항 전체 알림 (중앙 DB, 오너 적용)
-- 대상: tb_notification 허용 조합에 NOTICE_POSTED / NOTICE 추가 (데이터 변경 없음)
-- 영향 범위: 알림함. 전체 알림 서버 코드보다 먼저 적용해야 한다.
-- 선행: 20270101_1200
-- rollback: db/migrations/20270101_1800_add_notice_notification_rollback.sql
-- tenant: V22__add_notice_notification.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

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

COMMIT;
