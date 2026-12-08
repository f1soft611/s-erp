-- [적용 전] 2026-12-08 영업관리(SALES) 변경 이력 문서 종류 상위 연결
-- 배경: s-erp_central(운영)에는 CHANGE_DOC_TYPE의 SALES_QUOTATION(견적)·SALES_DELIVERY_PLAN(출하계획)·
--   SALES_DELIVERY(출하등록)·SALES_STATEMENT(거래명세서)·SALES_DESTINATION(납품처)이 SALES(영업관리) 모듈
--   밑에 연결되어 있으나, 그걸 넣은 스크립트가 저장소에 없었다. 20261202_010 계층 시드는 SALES_ORDER(수주)만
--   SALES 밑으로 연결했고, 나중에 20261203_001·20261203_010이 추가한 이 5개 문서종류는 항목만 추가하고
--   상위 연결은 하지 않았다.
-- 대상: tb_common_code_item. 5개 항목의 parent_item_id가 비어 있을 때만 SALES 모듈로 채운다.
--   SALES 모듈 항목 자체는 20261202_010이 이미 만들어 두므로 이 스크립트는 연결만 한다(새 행 추가 없음).
-- 선행: 20261202_001(그룹 시드), 20261203_001·20261203_010(문서종류 5건), 20261202_010(SALES 모듈)
-- 모든 테넌트 대상. 이미 연결된 환경(운영)에서 다시 실행해도 아무것도 바뀌지 않아 안전하다(DB 이름 제약 없음).
BEGIN;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

UPDATE public.tb_common_code_item child
   SET parent_item_id = sales.common_code_item_id
  FROM public.tb_common_code_group doc_group
  JOIN public.tb_common_code_group module_group
    ON module_group.tenant_id = doc_group.tenant_id AND module_group.group_code = 'CHANGE_MODULE'
  JOIN public.tb_common_code_item sales
    ON sales.group_id = module_group.common_code_group_id AND sales.item_code = 'SALES'
 WHERE child.group_id = doc_group.common_code_group_id
   AND doc_group.group_code = 'CHANGE_DOC_TYPE'
   AND child.item_code IN (
       'SALES_QUOTATION', 'SALES_DELIVERY_PLAN', 'SALES_DELIVERY', 'SALES_STATEMENT', 'SALES_DESTINATION'
   )
   AND child.parent_item_id IS NULL;

COMMIT;

-- 확인(읽기 전용)
-- SELECT i.item_code, i.item_nm, p.item_code AS parent_code
--   FROM tb_common_code_item i
--   JOIN tb_common_code_group g ON g.common_code_group_id = i.group_id AND g.group_code = 'CHANGE_DOC_TYPE'
--   LEFT JOIN tb_common_code_item p ON p.common_code_item_id = i.parent_item_id
--  WHERE i.item_code IN ('SALES_QUOTATION','SALES_DELIVERY_PLAN','SALES_DELIVERY','SALES_STATEMENT','SALES_DESTINATION');
--  -- parent_code가 전부 'SALES'이어야 한다
