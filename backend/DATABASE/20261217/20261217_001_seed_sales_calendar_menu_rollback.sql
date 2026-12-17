-- 롤백: 20261217_001_seed_sales_calendar_menu.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DELETE FROM public.tb_role_menu_permission
 WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'SALES_CALENDAR');

DELETE FROM public.tb_menu_permission
 WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'SALES_CALENDAR');

DELETE FROM public.tb_menu WHERE menu_code = 'SALES_CALENDAR';

COMMIT;
