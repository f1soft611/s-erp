-- 20261207_004 재고입출마감 메뉴·권한 rollback
BEGIN;
DELETE FROM public.tb_role_menu_permission
 WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'MATERIALS_STOCK_CLOSING');
DELETE FROM public.tb_menu WHERE menu_code = 'MATERIALS_STOCK_CLOSING';
COMMIT;
