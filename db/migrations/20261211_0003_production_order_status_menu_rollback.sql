-- 롤백: 20261211_0003_production_order_status_menu.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DELETE FROM public.tb_role_menu_permission
 WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'PR_ORDER_STATUS');

DELETE FROM public.tb_menu WHERE menu_code = 'PR_ORDER_STATUS';

COMMIT;
