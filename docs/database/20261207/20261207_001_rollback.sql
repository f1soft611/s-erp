-- psql: provide target_tenant_id and the provenance booleans measured BEFORE the seed ran;
-- true means this seed actually created that object. Unknown or pre-existing => false (keep).
--   psql -v ON_ERROR_STOP=1 -v target_tenant_id=<id> -v rollback_purchase=true|false
--        -v rollback_semi=true|false -v rollback_group=true|false -f <this file>
BEGIN;

DELETE FROM public.tb_common_code_item item
USING public.tb_common_code_group grp
WHERE grp.common_code_group_id = item.group_id
  AND grp.tenant_id = item.tenant_id
  AND grp.tenant_id = :'target_tenant_id'::bigint
  AND grp.group_code = 'WORK_STANDARD_BOM_TYPE'
  AND ((item.item_code = 'PURCHASE' AND :'rollback_purchase'::boolean)
    OR (item.item_code = 'SEMI' AND :'rollback_semi'::boolean));

DELETE FROM public.tb_common_code_group grp
WHERE grp.tenant_id = :'target_tenant_id'::bigint
  AND grp.group_code = 'WORK_STANDARD_BOM_TYPE'
  AND :'rollback_group'::boolean
  AND NOT EXISTS (SELECT 1 FROM public.tb_common_code_item item
                  WHERE item.group_id = grp.common_code_group_id);

COMMIT;
