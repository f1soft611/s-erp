-- 20261228_001 롤백: 저장된 일정과 전사일정 권한 부여가 모두 사라진다.
BEGIN;
SET LOCAL lock_timeout = '5s';
DELETE FROM public.tb_role_menu_permission
 WHERE permission_id IN (SELECT permission_id FROM public.tb_permission WHERE permission_code = 'SCHEDULE_COMPANY');
DELETE FROM public.tb_menu_permission
 WHERE permission_id IN (SELECT permission_id FROM public.tb_permission WHERE permission_code = 'SCHEDULE_COMPANY');
DELETE FROM public.tb_permission WHERE permission_code = 'SCHEDULE_COMPANY';
DROP TABLE public.tb_groupware_schedule_share_dt;
DROP TABLE public.tb_groupware_schedule_hd;
COMMIT;
