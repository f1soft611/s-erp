-- [적용 전] 2026-12-03 SALES_DESTINATION 이력 문서 종류 공통코드 롤백
BEGIN;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

DELETE FROM public.tb_common_code_item i
USING public.tb_common_code_group g
WHERE i.group_id = g.common_code_group_id
  AND g.group_code = 'CHANGE_DOC_TYPE'
  AND i.item_code = 'SALES_DESTINATION'
  AND i.item_dc = 'sales-delete-audit:20261203-010';

COMMIT;
