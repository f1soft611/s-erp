-- [적용 전] 2026-12-03 영업 문서 변경 이력 종류 공통코드 롤백
-- 본 작업에서 추가한 네 항목만 제거한다.
BEGIN;

DELETE FROM public.tb_common_code_item item
USING public.tb_common_code_group grp
WHERE grp.common_code_group_id = item.group_id
  AND grp.tenant_id = item.tenant_id
  AND grp.group_code = 'CHANGE_DOC_TYPE'
  AND item.item_code IN (
      'SALES_QUOTATION',
      'SALES_DELIVERY_PLAN',
      'SALES_DELIVERY',
      'SALES_STATEMENT'
  );

COMMIT;
