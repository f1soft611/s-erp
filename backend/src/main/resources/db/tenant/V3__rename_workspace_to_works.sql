-- 협업공간 명칭을 Works 로 바꾼다(메뉴명, 변경 이력 문서 종류명). 직접 바꾼 이름은 건드리지 않는다.
UPDATE public.tb_menu SET menu_nm = 'Works' WHERE menu_code = 'GW_WORKSPACE' AND menu_nm = '협업공간';

UPDATE public.tb_common_code_item SET item_nm = 'Works 글'
 WHERE item_code = 'WORKSPACE_POST' AND item_nm = '협업공간 글'
   AND group_id IN (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'CHANGE_DOC_TYPE');
