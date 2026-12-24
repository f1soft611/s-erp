-- 20261224_1000 롤백: 저장된 위젯 설정이 함께 삭제된다.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP TABLE IF EXISTS public.tb_user_dashboard_widget;
COMMIT;
