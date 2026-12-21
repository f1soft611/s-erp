-- docs/database/20261218/20261218_001_seed_purchase_calendar_menu_rollback.sql
-- 롤백: 20261218_001_seed_purchase_calendar_menu.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DELETE FROM public.tb_role_menu_permission
 WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'PURCHASE_CALENDAR');

DELETE FROM public.tb_menu_permission
 WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'PURCHASE_CALENDAR');

DELETE FROM public.tb_menu WHERE menu_code = 'PURCHASE_CALENDAR';

COMMIT;
