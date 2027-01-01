-- 20270101_1200_add_workspace_chart_notify 롤백: 방 차트 설정·알림 설정·방 알림이 사라지고, 기본 보기가 표·간트인 방은 피드가 된다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

DELETE FROM public.tb_notification WHERE source_type = 'WORKSPACE_EVENT';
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
    );

DROP TABLE IF EXISTS public.tb_groupware_workspace_notify_dt;
DROP TABLE IF EXISTS public.tb_groupware_workspace_chart_dt;

UPDATE public.tb_groupware_workspace_room SET default_view = 'feed' WHERE default_view IN ('grid', 'gantt');
ALTER TABLE public.tb_groupware_workspace_room
    DROP CONSTRAINT IF EXISTS ck_gw_workspace_room_view;
ALTER TABLE public.tb_groupware_workspace_room
    ADD CONSTRAINT ck_gw_workspace_room_view CHECK (default_view IN ('kanban', 'feed', 'list', 'file'));
ALTER TABLE public.tb_groupware_workspace_room
    DROP CONSTRAINT IF EXISTS ck_gw_workspace_room_notify,
    DROP COLUMN IF EXISTS notify_yn;

COMMIT;
