-- psql: provide target_tenant_id and provenance booleans measured BEFORE the seed ran;
-- true means this seed actually created that item. Unknown or pre-existing => false (keep).
--   psql -v ON_ERROR_STOP=1 -v target_tenant_id=<id> -v rollback_sub=true|false -v rollback_set=true|false
--        -v revert_sub_label=true|false -f <this file>
-- revert_sub_label=true converts SUB back to the legacy label '부재료'. SET rows (if any) are left as is.
BEGIN;

UPDATE public.tb_co_work_standard_sub_material_dt
SET bom_type = '부재료'
WHERE tenant_id = :'target_tenant_id'::bigint
  AND bom_type = 'SUB'
  AND :'revert_sub_label'::boolean;

DELETE FROM public.tb_common_code_item item
USING public.tb_common_code_group grp
WHERE grp.common_code_group_id = item.group_id
  AND grp.tenant_id = item.tenant_id
  AND grp.tenant_id = :'target_tenant_id'::bigint
  AND grp.group_code = 'WORK_STANDARD_BOM_TYPE'
  AND ((item.item_code = 'SUB' AND :'rollback_sub'::boolean)
    OR (item.item_code = 'SET' AND :'rollback_set'::boolean));

COMMIT;
