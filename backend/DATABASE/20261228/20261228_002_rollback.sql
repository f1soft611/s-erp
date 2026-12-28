-- 롤백: 20261228_1500_seed_tenant_management_menu.sql (중앙 DB, 오너 적용)
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

-- 권한 행과 즐겨찾기는 menu_id FK cascade로 함께 삭제된다. 화면 메뉴를 먼저 지운다.
DELETE FROM public.tb_menu WHERE menu_code = 'ST_TENANT';
DELETE FROM public.tb_menu g WHERE g.menu_code = 'ST_PLATFORM'
   AND NOT EXISTS (SELECT 1 FROM public.tb_menu c WHERE c.parent_menu_id = g.menu_id);

COMMIT;
