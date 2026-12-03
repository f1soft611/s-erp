-- [적용 전] 2026-12-03 영업관리 납품처 삭제 이력 문서 종류 공통코드
-- DB MCP 조회에서 CHANGE_DOC_TYPE 그룹 및 SALES_DESTINATION 미등록을 확인했다.
BEGIN;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

INSERT INTO public.tb_common_code_item
    (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at)
SELECT g.tenant_id, g.common_code_group_id, 'SALES_DESTINATION', '납품처',
       'sales-delete-audit:20261203-010', 60, 'Y'
FROM public.tb_common_code_group g
WHERE g.group_code = 'CHANGE_DOC_TYPE'
  AND g.use_at = 'Y'
ON CONFLICT (group_id, item_code) DO NOTHING;

COMMIT;
