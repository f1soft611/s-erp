-- 롤백: 20261230_1000_rename_workspace_menu_to_works.sql (중앙 DB, 오너 적용)
-- tenant: 불필요 — 롤백 전용
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

UPDATE public.tb_menu SET menu_nm = '협업공간' WHERE menu_code = 'GW_WORKSPACE' AND menu_nm = 'Works';

UPDATE public.tb_common_code_item SET item_nm = '협업공간 글'
 WHERE item_code = 'WORKSPACE_POST' AND item_nm = 'Works 글'
   AND group_id IN (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');

COMMIT;
