-- Purpose: reverse the prepared work-standard category relation and its marked seed items.
-- Targets: tb_co_work_standard_change_type_dt, tb_co_work_standard_hd,
--          tb_common_code_group, tb_common_code_item.
-- Impact: removes only marked seed items and the relation, never changes header scalars.
-- Prerequisite: forward migration applied on development DB; no unrepresentable selections
-- or use of either new code. Review other consumers and dependencies before rollback.
-- Rollback of this rollback: restore from backup or reapply the approved forward migration.
-- Status: prepared, not applied; owner approval required.
BEGIN;

DO $preflight$
BEGIN
    IF current_database() <> 's-erp_central_dev' THEN
        RAISE EXCEPTION 'This rollback targets s-erp_central_dev only.';
    END IF;
END
$preflight$;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item,
    public.tb_co_work_standard_hd, public.tb_co_work_standard_change_type_dt
    IN ACCESS EXCLUSIVE MODE;

DO $guard$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.tb_co_work_standard_change_type_dt
        GROUP BY tenant_id, work_standard_id HAVING COUNT(*) > 1
    ) OR EXISTS (
        SELECT 1
        FROM public.tb_co_work_standard_change_type_dt d
        JOIN public.tb_co_work_standard_hd h
          ON h.work_standard_id = d.work_standard_id AND h.tenant_id = d.tenant_id
        WHERE d.change_type_code IS DISTINCT FROM h.change_type_code
    ) THEN
        RAISE EXCEPTION 'Category selections cannot be represented by the legacy header scalar.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.tb_co_work_standard_hd
        WHERE change_type_code IN ('SUB_MATERIAL_CHANGE', 'SET_PRODUCT_CHANGE')
    ) OR EXISTS (
        SELECT 1 FROM public.tb_co_work_standard_change_type_dt
        WHERE change_type_code IN ('SUB_MATERIAL_CHANGE', 'SET_PRODUCT_CHANGE')
    ) THEN
        RAISE EXCEPTION 'New change category is in use; rollback is unsafe.';
    END IF;
END
$guard$;

DELETE FROM public.tb_common_code_item i
USING public.tb_common_code_group g
WHERE i.group_id = g.common_code_group_id
  AND i.tenant_id = g.tenant_id
  AND g.group_code = 'WORK_STANDARD_CHANGE_TYPE'
  AND i.item_code IN ('SUB_MATERIAL_CHANGE', 'SET_PRODUCT_CHANGE')
  AND i.item_dc = 'work-standard-change-categories:20261211-002';

DROP TABLE public.tb_co_work_standard_change_type_dt;

COMMIT;
