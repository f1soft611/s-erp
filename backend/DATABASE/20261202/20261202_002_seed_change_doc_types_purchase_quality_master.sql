-- [적용 전] 2026-12-02 변경 이력 문서 종류 공통코드 추가(구매자재·품질·기준정보)
-- 대상 그룹: CHANGE_DOC_TYPE(변경 이력 문서 종류). 그룹은 20261202_001 시드가 만들며, 이 스크립트는 항목만 추가한다.
-- 모든 테넌트(tb_tenant)에 없는 항목만 추가하고, 이미 있는 값은 변경하지 않는다(ON CONFLICT DO NOTHING).
-- 코드는 ChangeDoc enum 이름, 이름은 화면 표시명이다. 20261202_001(그룹·SALES_ORDER 시드)을 먼저 적용해야 한다.
BEGIN;

CREATE TEMP TABLE change_doc_seed (
    item_code varchar(50),
    item_nm varchar(200),
    item_sort integer
) ON COMMIT DROP;

INSERT INTO change_doc_seed VALUES
    ('PURCHASE_REQUEST',         '구매요청',     20),
    ('PURCHASE_CONFIRM',         '구매요청확정', 30),
    ('PURCHASE_ORDER',           '발주',         40),
    ('PURCHASE_ARRIVAL',         '가입고',       50),
    ('PURCHASE_RECEIPT',         '입고',         60),
    ('PURCHASE_OUTBOUND_REQUEST','출고의뢰',     70),
    ('PURCHASE_OUTBOUND',        '출고',         80),
    ('QUALITY_INSPECTION',       '수입검사',     90),
    ('MATERIAL',                 '품목',        100),
    ('ITEM_PURCHASE_PRICE',      '매입단가',    110),
    ('ITEM_SALES_PRICE',         '매출단가',    120);

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at)
SELECT g.tenant_id, g.common_code_group_id, s.item_code, s.item_nm, 'history-code-seed:20261202-002', s.item_sort, 'Y'
FROM public.tb_common_code_group g
CROSS JOIN change_doc_seed s
WHERE g.group_code = 'CHANGE_DOC_TYPE'
ON CONFLICT (group_id, item_code) DO NOTHING;

COMMIT;
