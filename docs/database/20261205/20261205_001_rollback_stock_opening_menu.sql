-- [롤백] 20261205_001 기초재고 메뉴·권한. 사용자 즐겨찾기가 있으면 중단한다(즐겨찾기가 메뉴를 참조).
BEGIN;

DO $preflight$
BEGIN
    IF EXISTS (SELECT 1 FROM public.tb_user_menu_favorite f
                 JOIN public.tb_menu m ON m.menu_id = f.menu_id
                WHERE m.menu_code LIKE 'MATERIALS_STOCK%') THEN
        RAISE EXCEPTION '기초재고 메뉴를 즐겨찾기에 담은 사용자가 있어 롤백할 수 없습니다. 먼저 즐겨찾기를 정리하십시오.';
    END IF;
END
$preflight$;

DELETE FROM public.tb_role_menu_permission
 WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code LIKE 'MATERIALS_STOCK%');

DELETE FROM public.tb_menu
 WHERE menu_code IN ('MATERIALS_STOCK_OPENING_CREATE', 'MATERIALS_STOCK_OPENING_STATUS');
DELETE FROM public.tb_menu
 WHERE menu_code = 'MATERIALS_STOCK';

COMMIT;
