-- Purpose: normalize work-standard revision categories and seed two common-code items.
-- Targets: tb_co_work_standard_hd, tb_co_work_standard_change_type_dt,
--          tb_common_code_group, tb_common_code_item.
-- Impact: one detail row per existing header; at most two new codes per active group.
-- Prerequisites: work-standard schema and common-code groups already exist; development DB only.
-- Rollback: 20261211_1450_work_standard_change_categories_rollback.sql (guarded).
-- Status: prepared, not applied; owner approval required.
BEGIN;

DO $preflight$
BEGIN
    IF current_database() <> 's-erp_central_dev' THEN
        RAISE EXCEPTION 'This migration targets s-erp_central_dev only.';
    END IF;
END
$preflight$;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item,
    public.tb_co_work_standard_hd IN SHARE ROW EXCLUSIVE MODE;

DO $preflight$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.tb_common_code_group
        WHERE group_code = 'WORK_STANDARD_CHANGE_TYPE' AND use_at = 'Y'
    ) THEN
        RAISE EXCEPTION 'No active WORK_STANDARD_CHANGE_TYPE group exists; create it separately.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.tb_common_code_group
        WHERE group_code = 'WORK_STANDARD_CHANGE_TYPE'
          AND (use_at IS DISTINCT FROM 'Y' OR parent_group_id IS NOT NULL)
    ) OR EXISTS (
        SELECT 1 FROM public.tb_common_code_group
        WHERE group_code = 'WORK_STANDARD_CHANGE_TYPE'
        GROUP BY tenant_id HAVING COUNT(*) > 1
    ) OR EXISTS (
        SELECT 1 FROM public.tb_co_work_standard_hd h
        WHERE NOT EXISTS (
            SELECT 1 FROM public.tb_common_code_group g
            WHERE g.tenant_id = h.tenant_id
              AND g.group_code = 'WORK_STANDARD_CHANGE_TYPE'
              AND g.use_at = 'Y'
        )
    ) THEN
        RAISE EXCEPTION 'Missing or incompatible WORK_STANDARD_CHANGE_TYPE group.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.tb_common_code_group g
        JOIN public.tb_common_code_item i ON i.group_id = g.common_code_group_id
        JOIN (VALUES
            ('NEW', '신규등록'),
            ('QUALITY_ANALYSIS_SPEC_CHANGE', '품질분석규격변경'),
            ('FORMULA_CHANGE', '배합변경'),
            ('PROCESS_CHANGE', '공정변경'),
            ('SUB_MATERIAL_CHANGE', '부재료변경'),
            ('SET_PRODUCT_CHANGE', '셋트제품변경')
        ) AS expected(item_code, item_nm) ON expected.item_code = i.item_code
        WHERE g.group_code = 'WORK_STANDARD_CHANGE_TYPE'
          AND (i.tenant_id IS DISTINCT FROM g.tenant_id
            OR i.item_nm IS DISTINCT FROM expected.item_nm
            OR i.use_at IS DISTINCT FROM 'Y'
            OR i.parent_item_id IS NOT NULL)
    ) THEN
        RAISE EXCEPTION 'Existing WORK_STANDARD_CHANGE_TYPE item conflicts with required code.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.tb_common_code_group g
        JOIN public.tb_common_code_item i ON i.group_id = g.common_code_group_id
        WHERE g.group_code = 'WORK_STANDARD_CHANGE_TYPE'
          AND i.item_code IN ('NEW', 'QUALITY_ANALYSIS_SPEC_CHANGE', 'FORMULA_CHANGE',
                              'PROCESS_CHANGE', 'SUB_MATERIAL_CHANGE', 'SET_PRODUCT_CHANGE')
        GROUP BY g.common_code_group_id, i.item_code HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Duplicate WORK_STANDARD_CHANGE_TYPE item codes.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.tb_common_code_group g
        JOIN public.tb_common_code_item i ON i.group_id = g.common_code_group_id
        WHERE g.group_code = 'WORK_STANDARD_CHANGE_TYPE'
          AND i.item_code IN ('SUB_MATERIAL_CHANGE', 'SET_PRODUCT_CHANGE')
          AND i.item_dc = 'work-standard-change-categories:20261211-002'
    ) THEN
        RAISE EXCEPTION 'Seed marker already exists; ownership cannot be established.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.tb_common_code_group g
        WHERE g.group_code = 'WORK_STANDARD_CHANGE_TYPE'
          AND (SELECT COALESCE(MAX(i.sort_order), 0)::bigint
               FROM public.tb_common_code_item i
               WHERE i.group_id = g.common_code_group_id)
              + 10 * (SELECT COUNT(*) FROM (VALUES ('SUB_MATERIAL_CHANGE'), ('SET_PRODUCT_CHANGE')) AS s(code)
                      WHERE NOT EXISTS (SELECT 1 FROM public.tb_common_code_item i
                                        WHERE i.group_id = g.common_code_group_id AND i.item_code = s.code))
              > 2147483647
    ) THEN
        RAISE EXCEPTION 'Insufficient sort_order range for new change categories.';
    END IF;
END
$preflight$;

CREATE TABLE public.tb_co_work_standard_change_type_dt (
    tenant_id BIGINT NOT NULL,
    work_standard_id BIGINT NOT NULL,
    change_type_code VARCHAR(100) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT NOT NULL,
    PRIMARY KEY (tenant_id, work_standard_id, change_type_code),
    FOREIGN KEY (work_standard_id, tenant_id)
        REFERENCES public.tb_co_work_standard_hd (work_standard_id, tenant_id)
);

INSERT INTO public.tb_co_work_standard_change_type_dt
    (tenant_id, work_standard_id, change_type_code, created_at, created_by)
SELECT tenant_id, work_standard_id, change_type_code, created_at, created_by
FROM public.tb_co_work_standard_hd;

WITH missing AS (
    SELECT g.tenant_id, g.common_code_group_id, s.item_code, s.item_nm,
           ROW_NUMBER() OVER (PARTITION BY g.common_code_group_id ORDER BY s.position) AS seq,
           (SELECT COALESCE(MAX(i.sort_order), 0)::bigint
            FROM public.tb_common_code_item i WHERE i.group_id = g.common_code_group_id) AS max_sort
    FROM public.tb_common_code_group g
    CROSS JOIN (VALUES
        ('SUB_MATERIAL_CHANGE', '부재료변경', 1),
        ('SET_PRODUCT_CHANGE', '셋트제품변경', 2)
    ) AS s(item_code, item_nm, position)
    WHERE g.group_code = 'WORK_STANDARD_CHANGE_TYPE' AND g.use_at = 'Y'
      AND NOT EXISTS (
          SELECT 1 FROM public.tb_common_code_item i
          WHERE i.group_id = g.common_code_group_id AND i.item_code = s.item_code
      )
)
INSERT INTO public.tb_common_code_item
    (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at)
SELECT tenant_id, common_code_group_id, item_code, item_nm,
       'work-standard-change-categories:20261211-002', (max_sort + 10 * seq)::integer, 'Y'
FROM missing;

COMMIT;
