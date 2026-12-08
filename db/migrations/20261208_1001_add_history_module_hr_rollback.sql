-- 20261208_1001 롤백(개발 DB 전용): EMPLOYEE·DEPARTMENT 상위 연결을 해제하고 HR 모듈 항목을 삭제한다.
BEGIN;
UPDATE public.tb_common_code_item i SET parent_item_id = NULL
  FROM public.tb_common_code_group g
 WHERE g.common_code_group_id = i.group_id AND g.group_code = 'CHANGE_DOC_TYPE' AND i.item_code IN ('EMPLOYEE', 'DEPARTMENT');
DELETE FROM public.tb_common_code_item m USING public.tb_common_code_group g
 WHERE g.common_code_group_id = m.group_id AND g.group_code = 'CHANGE_MODULE' AND m.item_code = 'HR';
COMMIT;
