-- [검토용/미적용] 이력관리 모듈과 문서 종류 계층.
-- 적용 전 대상 테넌트와 기존 그룹/항목의 상위 ID를 백업하고 매핑을 검토한다.
-- 기존 상위 연결이 다른 경우 전체 트랜잭션을 중단한다.
BEGIN;

CREATE TEMP TABLE history_doc_mapping (
    module_code varchar(20), module_name varchar(100), module_sort integer,
    doc_code varchar(50), doc_name varchar(200), doc_sort integer
) ON COMMIT DROP;

INSERT INTO history_doc_mapping VALUES
    ('SALES', '영업관리', 10, 'SALES_ORDER', '수주', 10),
    ('MATERIALS', '구매자재', 20, 'PURCHASE_REQUEST', '구매요청', 20),
    ('MATERIALS', '구매자재', 20, 'PURCHASE_CONFIRM', '구매요청확정', 30),
    ('MATERIALS', '구매자재', 20, 'PURCHASE_ORDER', '발주', 40),
    ('MATERIALS', '구매자재', 20, 'PURCHASE_ARRIVAL', '가입고', 50),
    ('MATERIALS', '구매자재', 20, 'PURCHASE_RECEIPT', '입고', 60),
    ('MATERIALS', '구매자재', 20, 'PURCHASE_OUTBOUND_REQUEST', '출고의뢰', 70),
    ('MATERIALS', '구매자재', 20, 'PURCHASE_OUTBOUND', '출고', 80),
    ('QUALITY', '품질', 30, 'QUALITY_INSPECTION', '수입검사', 90),
    ('COMMON', '기준정보', 40, 'MATERIAL', '품목', 100),
    ('COMMON', '기준정보', 40, 'ITEM_PURCHASE_PRICE', '매입단가', 110),
    ('COMMON', '기준정보', 40, 'ITEM_SALES_PRICE', '매출단가', 120);

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

INSERT INTO public.tb_common_code_group
    (tenant_id, group_code, group_nm, group_dc, module_cd, sort_order, use_at)
SELECT t.tenant_id, g.code, g.name, 'history-hierarchy-seed:20261202-010', 'SETTINGS', g.sort_order, 'Y'
FROM public.tb_tenant t
CROSS JOIN (VALUES ('CHANGE_MODULE', '변경 이력 모듈', 280),
                   ('CHANGE_DOC_TYPE', '변경 이력 문서 종류', 281)) AS g(code, name, sort_order)
ON CONFLICT (tenant_id, group_code) DO NOTHING;

DO $guard$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.tb_common_code_group parent
        JOIN public.tb_common_code_group child ON child.tenant_id = parent.tenant_id
        WHERE parent.group_code = 'CHANGE_MODULE' AND child.group_code = 'CHANGE_DOC_TYPE'
          AND (parent.parent_group_id IS NOT NULL OR
               (child.parent_group_id IS NOT NULL AND child.parent_group_id <> parent.common_code_group_id))
    ) THEN
        RAISE EXCEPTION 'Existing history group hierarchy conflicts; review before applying.';
    END IF;
END
$guard$;

UPDATE public.tb_common_code_group child
SET parent_group_id = parent.common_code_group_id
FROM public.tb_common_code_group parent
WHERE child.tenant_id = parent.tenant_id AND child.group_code = 'CHANGE_DOC_TYPE'
  AND parent.group_code = 'CHANGE_MODULE' AND child.parent_group_id IS NULL;

INSERT INTO public.tb_common_code_item
    (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at)
SELECT g.tenant_id, g.common_code_group_id, m.module_code, m.module_name,
       'history-hierarchy-seed:20261202-010', m.module_sort, 'Y'
FROM public.tb_common_code_group g
CROSS JOIN (SELECT DISTINCT module_code, module_name, module_sort FROM history_doc_mapping) m
WHERE g.group_code = 'CHANGE_MODULE'
ON CONFLICT (group_id, item_code) DO NOTHING;

INSERT INTO public.tb_common_code_item
    (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at)
SELECT g.tenant_id, g.common_code_group_id, m.doc_code, m.doc_name,
       'history-hierarchy-seed:20261202-010', m.doc_sort, 'Y'
FROM public.tb_common_code_group g CROSS JOIN history_doc_mapping m
WHERE g.group_code = 'CHANGE_DOC_TYPE'
ON CONFLICT (group_id, item_code) DO NOTHING;

DO $guard$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.tb_common_code_group child_group
        JOIN public.tb_common_code_group parent_group
          ON parent_group.tenant_id = child_group.tenant_id AND parent_group.group_code = 'CHANGE_MODULE'
        JOIN public.tb_common_code_item child ON child.group_id = child_group.common_code_group_id
        JOIN history_doc_mapping m ON m.doc_code = child.item_code
        JOIN public.tb_common_code_item parent ON parent.group_id = parent_group.common_code_group_id
          AND parent.item_code = m.module_code
        WHERE child_group.group_code = 'CHANGE_DOC_TYPE'
          AND child.parent_item_id IS NOT NULL AND child.parent_item_id <> parent.common_code_item_id
    ) THEN
        RAISE EXCEPTION 'Existing history item hierarchy conflicts; review before applying.';
    END IF;
END
$guard$;

UPDATE public.tb_common_code_item child
SET parent_item_id = parent.common_code_item_id
FROM public.tb_common_code_group child_group
JOIN public.tb_common_code_group parent_group
  ON parent_group.tenant_id = child_group.tenant_id AND parent_group.group_code = 'CHANGE_MODULE'
JOIN public.tb_common_code_item parent ON parent.group_id = parent_group.common_code_group_id
JOIN history_doc_mapping m ON m.module_code = parent.item_code
WHERE child.group_id = child_group.common_code_group_id AND child_group.group_code = 'CHANGE_DOC_TYPE'
  AND child.item_code = m.doc_code AND child.parent_item_id IS NULL;

COMMIT;
