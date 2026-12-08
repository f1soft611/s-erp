-- 20261203_004 작업표준서 공통코드 seed의 JDBC 실행용 사본. 원본의 psql 변수 :'target_tenant_id'를 테넌트 1(개발 DB 유일 테넌트)로 치환했다.
-- 원본: backend/DATABASE/20261203/20261203_004_seed_work_standard_common_codes.sql (그 외 내용 동일)
BEGIN;

LOCK TABLE public.tb_tenant IN SHARE MODE;
LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE work_standard_seed_target ON COMMIT DROP AS
SELECT tenant_id
FROM public.tb_tenant
WHERE tenant_id = '1'::bigint
  AND use_at = 'Y';

DO $guard$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_temp.work_standard_seed_target) THEN
        RAISE EXCEPTION 'Target tenant does not exist or is inactive.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.tb_common_code_group
        WHERE tenant_id = (SELECT tenant_id FROM pg_temp.work_standard_seed_target)
          AND group_code = 'WORK_STANDARD_CHANGE_TYPE'
          AND (use_at <> 'Y' OR parent_group_id IS NOT NULL)
    ) THEN
        RAISE EXCEPTION 'Existing WORK_STANDARD_CHANGE_TYPE group must be active and have no parent.';
    END IF;
END
$guard$;

INSERT INTO public.tb_common_code_group (
    tenant_id, group_code, group_nm, group_dc, sort_order, use_at
)
SELECT '1'::bigint, 'WORK_STANDARD_CHANGE_TYPE', '작업표준서 변경구분', NULL::varchar, 0, 'Y'
ON CONFLICT (tenant_id, group_code) DO NOTHING;

DO $guard$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM (
            VALUES
                ('NEW', '신규등록', 10),
                ('QUALITY_ANALYSIS_SPEC_CHANGE', '품질분석규격변경', 20),
                ('FORMULA_CHANGE', '배합변경', 30),
                ('PROCESS_CHANGE', '공정변경', 40)
        ) AS seed(item_code, item_nm, sort_order)
        JOIN public.tb_common_code_group grp
          ON grp.tenant_id = (SELECT tenant_id FROM pg_temp.work_standard_seed_target)
         AND grp.group_code = 'WORK_STANDARD_CHANGE_TYPE'
        JOIN public.tb_common_code_item item
          ON item.group_id = grp.common_code_group_id
         AND item.item_code = seed.item_code
        WHERE item.tenant_id <> grp.tenant_id
           OR item.item_nm IS DISTINCT FROM seed.item_nm
           OR item.use_at <> 'Y'
           OR item.sort_order <> seed.sort_order
    ) THEN
        RAISE EXCEPTION 'Existing WORK_STANDARD_CHANGE_TYPE items conflict with required seed.';
    END IF;
END
$guard$;

INSERT INTO public.tb_common_code_item (
    tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at
)
SELECT g.tenant_id, g.common_code_group_id, seed.item_code, seed.item_nm, NULL::varchar, seed.sort_order, 'Y'
FROM (
    VALUES
        ('NEW', '신규등록', 10),
        ('QUALITY_ANALYSIS_SPEC_CHANGE', '품질분석규격변경', 20),
        ('FORMULA_CHANGE', '배합변경', 30),
        ('PROCESS_CHANGE', '공정변경', 40)
) AS seed(item_code, item_nm, sort_order)
JOIN public.tb_common_code_group g
  ON g.tenant_id = '1'::bigint
 AND g.group_code = 'WORK_STANDARD_CHANGE_TYPE'
 AND g.use_at = 'Y'
 AND g.parent_group_id IS NULL
ON CONFLICT (group_id, item_code) DO NOTHING;

DO $history_hierarchy_guard$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.tb_tenant tenant
        LEFT JOIN public.tb_common_code_group module_group
          ON module_group.tenant_id = tenant.tenant_id
         AND module_group.group_code = 'CHANGE_MODULE'
        LEFT JOIN public.tb_common_code_group doc_group
          ON doc_group.tenant_id = tenant.tenant_id
         AND doc_group.group_code = 'CHANGE_DOC_TYPE'
        LEFT JOIN public.tb_common_code_item module_item
          ON module_item.group_id = module_group.common_code_group_id
         AND module_item.item_code = 'COMMON'
        WHERE module_group.common_code_group_id IS NULL
           OR doc_group.common_code_group_id IS NULL
           OR module_item.common_code_item_id IS NULL
           OR module_group.parent_group_id IS NOT NULL
           OR module_group.use_at IS DISTINCT FROM 'Y'
           OR doc_group.use_at IS DISTINCT FROM 'Y'
           OR doc_group.parent_group_id IS DISTINCT FROM module_group.common_code_group_id
           OR module_item.tenant_id IS DISTINCT FROM tenant.tenant_id
           OR module_item.item_nm IS DISTINCT FROM '기준정보'
           OR module_item.sort_order IS DISTINCT FROM 40
           OR module_item.use_at IS DISTINCT FROM 'Y'
           OR module_item.parent_item_id IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'Missing or incompatible CHANGE_MODULE/CHANGE_DOC_TYPE hierarchy or COMMON item.';
    END IF;
END
$history_hierarchy_guard$;

DO $guard$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.tb_common_code_group grp
        JOIN public.tb_common_code_item module_item
          ON module_item.group_id = grp.parent_group_id
         AND module_item.item_code = 'COMMON'
        JOIN public.tb_common_code_item item
          ON item.group_id = grp.common_code_group_id
         AND item.item_code = 'WORK_STANDARD'
        WHERE grp.group_code = 'CHANGE_DOC_TYPE'
          AND (item.tenant_id IS DISTINCT FROM grp.tenant_id
            OR item.item_nm IS DISTINCT FROM '작업표준서'
            OR item.sort_order IS DISTINCT FROM 140
            OR item.use_at IS DISTINCT FROM 'Y'
            OR item.parent_item_id IS DISTINCT FROM module_item.common_code_item_id)
    ) THEN
        RAISE EXCEPTION 'Existing CHANGE_DOC_TYPE WORK_STANDARD item conflicts with required seed.';
    END IF;
END
$guard$;

INSERT INTO public.tb_common_code_item (
    tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, parent_item_id
)
SELECT doc_group.tenant_id, doc_group.common_code_group_id, seed.item_code, seed.item_nm,
       'history-code-seed:20261203-004', seed.sort_order, 'Y', module_item.common_code_item_id
FROM public.tb_common_code_group doc_group
JOIN public.tb_common_code_item module_item
  ON module_item.group_id = doc_group.parent_group_id
 AND module_item.tenant_id = doc_group.tenant_id
 AND module_item.item_code = 'COMMON'
CROSS JOIN (VALUES ('WORK_STANDARD', '작업표준서', 140)) AS seed(item_code, item_nm, sort_order)
WHERE doc_group.group_code = 'CHANGE_DOC_TYPE'
ON CONFLICT (group_id, item_code) DO NOTHING;

COMMIT;
