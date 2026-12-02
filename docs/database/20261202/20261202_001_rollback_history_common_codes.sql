-- [롤백] 20261202_001 이력관리 공통코드 시드. 시드가 넣은 행(group_dc/item_dc 표식)만 삭제한다.
BEGIN;

DELETE FROM public.tb_common_code_item
WHERE item_dc = 'history-code-seed:20261202-001';

DELETE FROM public.tb_common_code_group g
WHERE g.group_dc = 'history-code-seed:20261202-001'
  AND NOT EXISTS (SELECT 1 FROM public.tb_common_code_item i WHERE i.group_id = g.common_code_group_id);

COMMIT;
