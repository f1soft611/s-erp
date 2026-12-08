-- 20261207_001_seed_work_standard_bom_type 의 JDBC 실행용 사본. psql 변수 :'target_tenant_id'를 테넌트 1(개발 DB 유일 테넌트)로 치환했다. 그 외 내용은 원본(backend/DATABASE/20261207)과 같다.
-- psql: provide target_tenant_id, e.g. psql -v ON_ERROR_STOP=1 -v target_tenant_id=<id> -f <this file>
-- Seeds the work-standard formula BOM type common code (WORK_STANDARD_BOM_TYPE) for one tenant.
BEGIN;

LOCK TABLE public.tb_tenant IN SHARE MODE;
LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE work_standard_bom_seed_target ON COMMIT DROP AS
SELECT tenant_id
FROM public.tb_tenant
WHERE tenant_id = '1'::bigint
  AND use_at = 'Y';

DO $guard$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_temp.work_standard_bom_seed_target) THEN
        RAISE EXCEPTION 'Target tenant does not exist or is inactive.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.tb_common_code_group
        WHERE tenant_id = (SELECT tenant_id FROM pg_temp.work_standard_bom_seed_target)
          AND group_code = 'WORK_STANDARD_BOM_TYPE'
          AND (use_at <> 'Y' OR parent_group_id IS NOT NULL)
    ) THEN
        RAISE EXCEPTION 'Existing WORK_STANDARD_BOM_TYPE group must be active and have no parent.';
    END IF;
END
$guard$;

INSERT INTO public.tb_common_code_group (
    tenant_id, group_code, group_nm, group_dc, sort_order, use_at
)
SELECT '1'::bigint, 'WORK_STANDARD_BOM_TYPE', '작업표준서 BOM구분', NULL::varchar, 0, 'Y'
ON CONFLICT (tenant_id, group_code) DO NOTHING;

DO $guard$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM (
            VALUES
                ('PURCHASE', '구매품', 10),
                ('SEMI', '반제품', 20)
        ) AS seed(item_code, item_nm, sort_order)
        JOIN public.tb_common_code_group grp
          ON grp.tenant_id = (SELECT tenant_id FROM pg_temp.work_standard_bom_seed_target)
         AND grp.group_code = 'WORK_STANDARD_BOM_TYPE'
        JOIN public.tb_common_code_item item
          ON item.group_id = grp.common_code_group_id
         AND item.item_code = seed.item_code
        WHERE item.tenant_id <> grp.tenant_id
           OR item.item_nm IS DISTINCT FROM seed.item_nm
           OR item.use_at <> 'Y'
           OR item.sort_order <> seed.sort_order
    ) THEN
        RAISE EXCEPTION 'Existing WORK_STANDARD_BOM_TYPE items conflict with required seed.';
    END IF;
END
$guard$;

INSERT INTO public.tb_common_code_item (
    tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at
)
SELECT g.tenant_id, g.common_code_group_id, seed.item_code, seed.item_nm, NULL::varchar, seed.sort_order, 'Y'
FROM (
    VALUES
        ('PURCHASE', '구매품', 10),
        ('SEMI', '반제품', 20)
) AS seed(item_code, item_nm, sort_order)
JOIN public.tb_common_code_group g
  ON g.tenant_id = '1'::bigint
 AND g.group_code = 'WORK_STANDARD_BOM_TYPE'
 AND g.use_at = 'Y'
 AND g.parent_group_id IS NULL
ON CONFLICT (group_id, item_code) DO NOTHING;

COMMIT;
