-- [적용 전] 2026-12-03 영업 문서 변경 이력 종류 공통코드 추가
-- 대상: public.tb_common_code_group(CHANGE_DOC_TYPE), public.tb_common_code_item
-- 확인: DB MCP에서 SALES_ORDER만 확인했고 아래 네 항목은 없음을 확인했다.
-- 재실행 안전: 같은 테넌트의 동일 그룹에 같은 item_code가 있으면 추가하지 않는다.
BEGIN;

INSERT INTO public.tb_common_code_item (
    tenant_id,
    group_id,
    item_code,
    item_nm,
    sort_order,
    use_at
)
SELECT
    g.tenant_id,
    g.common_code_group_id,
    codes.item_code,
    codes.item_nm,
    codes.sort_order,
    'Y'
FROM public.tb_common_code_group g
CROSS JOIN (
    VALUES
        ('SALES_QUOTATION', '견적', 20),
        ('SALES_DELIVERY_PLAN', '출하계획', 30),
        ('SALES_DELIVERY', '출하등록', 40),
        ('SALES_STATEMENT', '거래명세서', 50)
) AS codes(item_code, item_nm, sort_order)
WHERE g.group_code = 'CHANGE_DOC_TYPE'
  AND NOT EXISTS (
      SELECT 1
      FROM public.tb_common_code_item existing
      WHERE existing.tenant_id = g.tenant_id
        AND existing.group_id = g.common_code_group_id
        AND existing.item_code = codes.item_code
  );

COMMIT;
