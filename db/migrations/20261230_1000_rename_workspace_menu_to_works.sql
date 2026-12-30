-- 20261230_1000 협업공간 → Works 명칭 변경 seed (중앙 DB, 오너 적용)
-- 목적: 그룹웨어 GW_WORKSPACE 메뉴명과 변경 이력 문서 종류명(WORKSPACE_POST)을 Works 로 바꾼다.
-- 대상: tb_menu.menu_nm, tb_common_code_item.item_nm. 스키마·메뉴 URL·권한 변경 없음.
-- 영향 범위: 메뉴명이 '협업공간' 그대로인 행만 바꾼다. 재실행해도 안전하다.
-- rollback: db/migrations/20261230_1000_rename_workspace_menu_to_works_rollback.sql
-- tenant: V3__rename_workspace_to_works.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

UPDATE public.tb_menu SET menu_nm = 'Works' WHERE menu_code = 'GW_WORKSPACE' AND menu_nm = '협업공간';

UPDATE public.tb_common_code_item SET item_nm = 'Works 글'
 WHERE item_code = 'WORKSPACE_POST' AND item_nm = '협업공간 글'
   AND group_id IN (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');

COMMIT;

-- 확인(읽기 전용)
-- SELECT tenant_id, menu_nm FROM tb_menu WHERE menu_code = 'GW_WORKSPACE';
