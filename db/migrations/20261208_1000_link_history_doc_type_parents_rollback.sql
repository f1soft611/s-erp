-- 20261208_1000 롤백: 보정한 9개 항목의 상위 연결을 해제한다(개발 DB 전용).
BEGIN;
UPDATE public.tb_common_code_item i
   SET parent_item_id = NULL
  FROM public.tb_common_code_group g
 WHERE g.common_code_group_id = i.group_id AND g.group_code = 'CHANGE_DOC_TYPE'
   AND i.item_code IN ('CUSTOMER','WAREHOUSE','EMPLOYEE','DEPARTMENT','SALES_QUOTATION','SALES_DELIVERY_PLAN',
                       'SALES_DELIVERY','SALES_STATEMENT','SALES_DESTINATION');
COMMIT;
