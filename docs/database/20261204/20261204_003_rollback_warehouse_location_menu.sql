-- [롤백] 20261204_003 Location관리 메뉴·권한. CO_LOCATION 메뉴와 그 권한만 삭제한다.
BEGIN;

DELETE FROM public.tb_role_menu_permission
 WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_LOCATION');

DELETE FROM public.tb_menu
 WHERE menu_code = 'CO_LOCATION';

COMMIT;
