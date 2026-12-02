-- [적용 전] 2026-12-02 변경 이력 문서 종류 공통코드 추가(기준정보 거래처·창고, 인사 부서)
-- 대상 그룹: CHANGE_DOC_TYPE(변경 이력 문서 종류). 그룹은 20261202_001 시드가 만들며, 이 스크립트는 항목만 추가한다.
-- 모든 테넌트의 그룹에 없는 항목만 추가하고, 이미 있는 값은 변경하지 않는다(ON CONFLICT DO NOTHING).
-- 코드는 ChangeDoc enum 이름, 이름은 화면 표시명이다. 20261202_001(그룹·SALES_ORDER 시드)을 먼저 적용해야 한다.
BEGIN;

CREATE TEMP TABLE change_doc_seed (
    item_code varchar(50),
    item_nm varchar(200),
    item_sort integer
) ON COMMIT DROP;

INSERT INTO change_doc_seed VALUES
    ('CUSTOMER',   '거래처', 140),
    ('WAREHOUSE',  '창고',   150),
    ('DEPARTMENT', '부서',   160);

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at)
SELECT g.tenant_id, g.common_code_group_id, s.item_code, s.item_nm, 'history-code-seed:20261202-007', s.item_sort, 'Y'
FROM public.tb_common_code_group g
CROSS JOIN change_doc_seed s
WHERE g.group_code = 'CHANGE_DOC_TYPE'
ON CONFLICT (group_id, item_code) DO NOTHING;

COMMIT;
