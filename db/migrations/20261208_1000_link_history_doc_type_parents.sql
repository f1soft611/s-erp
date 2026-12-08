-- 20261208_1000 변경 이력 문서 종류(CHANGE_DOC_TYPE) 상위 모듈 연결 보정 (개발 DB 전용)
-- 목적: 20261202_010 계층 seed가 다루지 않는 9개 항목의 parent_item_id를 s-erp_central(운영)과 같게 맞춘다.
--   COMMON: CUSTOMER, WAREHOUSE / HR: EMPLOYEE, DEPARTMENT / SALES: SALES_QUOTATION, SALES_DELIVERY_PLAN,
--   SALES_DELIVERY, SALES_STATEMENT, SALES_DESTINATION
-- 대상 테이블: tb_common_code_item (parent_item_id가 NULL인 위 9행만). 스키마 변경 없음.
-- 근거: 읽기 전용 MCP 대조 - s-erp_central은 모든 항목에 상위가 있고 개발 DB는 이 9건만 NULL.
-- 재실행해도 안전하다. 선행: 20261202_010. rollback: 위 9행의 parent_item_id를 NULL로 되돌린다(db/migrations/20261208_1000_link_history_doc_type_parents_rollback.sql).
BEGIN;

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central_dev' THEN
        RAISE EXCEPTION '개발 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

UPDATE public.tb_common_code_item i
   SET parent_item_id = m.common_code_item_id
  FROM (VALUES
        ('CUSTOMER', 'COMMON'), ('WAREHOUSE', 'COMMON'),
        ('EMPLOYEE', 'HR'), ('DEPARTMENT', 'HR'),
        ('SALES_QUOTATION', 'SALES'), ('SALES_DELIVERY_PLAN', 'SALES'), ('SALES_DELIVERY', 'SALES'),
        ('SALES_STATEMENT', 'SALES'), ('SALES_DESTINATION', 'SALES')
       ) AS map(doc_code, module_code)
  JOIN public.tb_common_code_group dg ON dg.group_code = 'CHANGE_DOC_TYPE'
  JOIN public.tb_common_code_group mg ON mg.group_code = 'CHANGE_MODULE' AND mg.tenant_id = dg.tenant_id
  JOIN public.tb_common_code_item m ON m.group_id = mg.common_code_group_id AND m.item_code = map.module_code
 WHERE i.group_id = dg.common_code_group_id
   AND i.item_code = map.doc_code
   AND i.parent_item_id IS NULL;

COMMIT;

-- 확인(읽기 전용)
-- SELECT count(*) FROM tb_common_code_item i JOIN tb_common_code_group g ON g.common_code_group_id = i.group_id
--  WHERE g.group_code = 'CHANGE_DOC_TYPE' AND i.parent_item_id IS NULL;  -- 0 이어야 한다
