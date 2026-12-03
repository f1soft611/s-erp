-- psql: provide target_tenant_id and all provenance booleans from the
-- pre-seed baseline; true means this migration actually created that object.
-- Set rollback_created_tables only if all five tables were created here.
BEGIN;

DELETE FROM public.tb_common_code_item item
USING public.tb_common_code_group grp
WHERE grp.common_code_group_id = item.group_id
  AND grp.tenant_id = item.tenant_id
  AND grp.group_code = 'CHANGE_DOC_TYPE'
  AND item.item_code = 'WORK_STANDARD'
  AND item.item_dc = 'history-code-seed:20261203-004';

DELETE FROM public.tb_common_code_item item
USING public.tb_common_code_group grp
WHERE grp.common_code_group_id = item.group_id
  AND grp.tenant_id = item.tenant_id
  AND grp.tenant_id = :'target_tenant_id'::bigint
  AND grp.group_code = 'WORK_STANDARD_CHANGE_TYPE'
  AND ((item.item_code = 'NEW' AND :'rollback_new'::boolean)
    OR (item.item_code = 'QUALITY_ANALYSIS_SPEC_CHANGE' AND :'rollback_quality'::boolean)
    OR (item.item_code = 'FORMULA_CHANGE' AND :'rollback_formula'::boolean)
    OR (item.item_code = 'PROCESS_CHANGE' AND :'rollback_process'::boolean));

DELETE FROM public.tb_common_code_group grp
WHERE grp.tenant_id = :'target_tenant_id'::bigint
  AND grp.group_code = 'WORK_STANDARD_CHANGE_TYPE'
  AND :'rollback_group'::boolean
  AND NOT EXISTS (SELECT 1 FROM public.tb_common_code_item item
                  WHERE item.group_id = grp.common_code_group_id);

\if :rollback_created_tables
DROP TABLE IF EXISTS public.tb_co_work_standard_process_dt;
DROP TABLE IF EXISTS public.tb_co_work_standard_formula_dt;
DROP TABLE IF EXISTS public.tb_co_work_standard_sub_material_dt;
DROP TABLE IF EXISTS public.tb_co_work_standard_set_product_dt;
DROP TABLE IF EXISTS public.tb_co_work_standard_hd;
\endif

\if :rollback_created_user_tenant_unique
DROP INDEX IF EXISTS public.uq_work_standard_tb_user_user_id_tenant_id_unique;
\endif

\if :rollback_created_process_map_tenant_unique
DROP INDEX IF EXISTS public.uq_work_standard_tb_process_group_process_map_id_tenant_id_unique;
\endif

COMMIT;
