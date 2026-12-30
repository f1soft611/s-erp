-- 20261230_1900 Works 알림 제거 (중앙 DB, 오너 적용)
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

DELETE FROM public.tb_notification WHERE event_type = 'WORKS_ROW_CHANGED';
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
DROP TABLE IF EXISTS public.tb_groupware_works_notify_dt;
ALTER TABLE public.tb_groupware_works_app_hd DROP CONSTRAINT IF EXISTS ck_gw_works_app_notify;
ALTER TABLE public.tb_groupware_works_app_hd
    DROP COLUMN IF EXISTS notify_yn,
    DROP COLUMN IF EXISTS notify_user_column_id,
    DROP COLUMN IF EXISTS notify_status_column_id;

COMMIT;
