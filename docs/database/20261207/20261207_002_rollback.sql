-- Set v_tenant_id to the same tenant used by 20261207_002_seed_work_standard_status_menu.sql.
-- Removes only the 작업표준서 현황 menu node (CO_WORK_STD_STATUS) and its grants.
BEGIN;
DO $rollback_work_standard_status_menu$
DECLARE
    v_tenant_id BIGINT := NULL;
    v_status_id BIGINT;
BEGIN
    IF v_tenant_id IS NULL THEN
        RAISE EXCEPTION 'Set v_tenant_id to the approved target tenant ID.';
    END IF;

    SELECT menu_id INTO v_status_id
    FROM public.tb_menu WHERE tenant_id = v_tenant_id AND menu_code = 'CO_WORK_STD_STATUS';
    IF v_status_id IS NULL THEN
        RETURN;
    END IF;

    DELETE FROM public.tb_role_menu_permission WHERE menu_id = v_status_id;
    DELETE FROM public.tb_menu_permission WHERE menu_id = v_status_id;
    DELETE FROM public.tb_menu WHERE menu_id = v_status_id;
END;
$rollback_work_standard_status_menu$;
COMMIT;
