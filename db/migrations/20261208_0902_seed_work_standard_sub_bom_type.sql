-- 20261207_004_seed_work_standard_sub_bom_type 의 JDBC 실행용 사본. psql 변수 :'target_tenant_id'를 테넌트 1(개발 DB 유일 테넌트)로 치환했다. 그 외 내용은 원본(backend/DATABASE/20261207)과 같다.
-- psql: provide target_tenant_id, e.g. psql -v ON_ERROR_STOP=1 -v target_tenant_id=<id> -f <this file>
-- Adds SUB(부재료)/SET(셋트제품) to WORK_STANDARD_BOM_TYPE and migrates legacy Korean sub-material bom_type values.
-- Requires 20261207_001 (group + PURCHASE/SEMI) to be applied first.
BEGIN;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE public.tb_co_work_standard_sub_material_dt IN SHARE ROW EXCLUSIVE MODE;

DO $guard$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.tb_common_code_group
        WHERE tenant_id = '1'::bigint
          AND group_code = 'WORK_STANDARD_BOM_TYPE'
          AND use_at = 'Y' AND parent_group_id IS NULL
    ) THEN
        RAISE EXCEPTION 'WORK_STANDARD_BOM_TYPE group not found. Apply 20261207_001 first.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM (VALUES ('SUB', '부재료', 30), ('SET', '셋트제품', 40)) AS seed(item_code, item_nm, sort_order)
        JOIN public.tb_common_code_group grp
          ON grp.tenant_id = '1'::bigint AND grp.group_code = 'WORK_STANDARD_BOM_TYPE'
        JOIN public.tb_common_code_item item
          ON item.group_id = grp.common_code_group_id AND item.item_code = seed.item_code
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
FROM (VALUES ('SUB', '부재료', 30), ('SET', '셋트제품', 40)) AS seed(item_code, item_nm, sort_order)
JOIN public.tb_common_code_group g
  ON g.tenant_id = '1'::bigint
 AND g.group_code = 'WORK_STANDARD_BOM_TYPE'
 AND g.use_at = 'Y'
 AND g.parent_group_id IS NULL
ON CONFLICT (group_id, item_code) DO NOTHING;

-- Legacy rows stored the Korean label. The sub-material tab now stores the common-code item code.
UPDATE public.tb_co_work_standard_sub_material_dt
SET bom_type = 'SUB'
WHERE tenant_id = '1'::bigint
  AND bom_type = '부재료';

COMMIT;
