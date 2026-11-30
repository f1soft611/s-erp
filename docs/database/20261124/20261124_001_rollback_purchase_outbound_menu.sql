-- 20261124_001 롤백: 구매자재 출고 메뉴·권한 삭제
-- 새 메뉴에 즐겨찾기가 남아 있으면 중단한다(사용자 데이터 보호). 화면 코드도 함께 되돌려야 한다.
BEGIN;

DO $rollback_purchase_outbound_menu$
BEGIN
    IF EXISTS (
        SELECT 1
          FROM public.tb_user_menu_favorite f
          JOIN public.tb_menu m ON m.menu_id = f.menu_id
         WHERE m.menu_code LIKE 'MATERIALS_OUTBOUND%'
    ) THEN
        RAISE EXCEPTION '출고 메뉴에 즐겨찾기가 있어 롤백을 중단합니다.';
    END IF;
END
$rollback_purchase_outbound_menu$;

DELETE FROM public.tb_role_menu_permission
 WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code LIKE 'MATERIALS_OUTBOUND%');

DELETE FROM public.tb_menu WHERE menu_code LIKE 'MATERIALS_OUTBOUND_%';
DELETE FROM public.tb_menu WHERE menu_code = 'MATERIALS_OUTBOUND';

COMMIT;
