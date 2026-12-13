-- 롤백: 20261210_1602_seed_production_order_menu.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DELETE FROM public.tb_role_menu_permission
 WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code IN ('PR_ORDER', 'PR_ORDER_CREATE'));

DELETE FROM public.tb_menu WHERE menu_code = 'PR_ORDER_CREATE';
DELETE FROM public.tb_menu WHERE menu_code = 'PR_ORDER';

COMMIT;
