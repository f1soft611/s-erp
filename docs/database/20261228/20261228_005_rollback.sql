-- 20261228_1901 롤백: CO_WORKDAY 메뉴·권한과 WORKDAY_TYPE 공통코드 삭제
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;
DELETE FROM public.tb_role_menu_permission WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_WORKDAY');
DELETE FROM public.tb_menu_permission WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_WORKDAY');
DELETE FROM public.tb_user_menu_favorite WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'CO_WORKDAY');
DELETE FROM public.tb_menu WHERE menu_code = 'CO_WORKDAY';
DELETE FROM public.tb_common_code_item WHERE group_id IN (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'WORKDAY_TYPE');
DELETE FROM public.tb_common_code_group WHERE group_code = 'WORKDAY_TYPE';
COMMIT;
