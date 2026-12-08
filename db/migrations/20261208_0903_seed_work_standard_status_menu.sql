-- 20261207_002 의 JDBC 실행용 사본. v_tenant_id를 테넌트 1(개발 DB 유일 테넌트)로 지정했다. 그 외 내용은 원본(backend/DATABASE/20261207)과 같다.
-- Set v_tenant_id to the explicitly approved target tenant before execution.
-- Adds 기준정보 > 작업표준서 관리 > 작업표준서 현황 (page key: work-standard-status).
-- Requires 20261111_003 (CO_WORK_STD parent). Existing nodes and grants are preserved on rerun.
BEGIN;
DO $work_standard_status_menu$
DECLARE
    v_tenant_id BIGINT := 1;
    v_module_id BIGINT;
    v_parent_id BIGINT;
    v_status_id BIGINT;
BEGIN
    IF v_tenant_id IS NULL THEN
        RAISE EXCEPTION 'Set v_tenant_id to the approved target tenant ID.';
    END IF;

    SELECT module_id INTO STRICT v_module_id
    FROM public.tb_menu
    WHERE tenant_id = v_tenant_id AND menu_code = 'CO_COMMON' AND use_at = 'Y';

    SELECT menu_id INTO STRICT v_parent_id
    FROM public.tb_menu
    WHERE tenant_id = v_tenant_id AND menu_code = 'CO_WORK_STD' AND module_id = v_module_id;

    INSERT INTO public.tb_menu (
        tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
        menu_url, sort_order, use_at, menu_dc
    ) VALUES (
        v_tenant_id, v_module_id, v_parent_id, 'CO_WORK_STD_STATUS', '작업표준서 현황',
        '/co/work-standard/work-standard-status', 20, 'Y',
        '등록된 작업표준서를 조회하고 상세보기, 수정, 개정, 삭제를 처리합니다.'
    ) ON CONFLICT (tenant_id, menu_code) DO NOTHING;

    SELECT menu_id INTO STRICT v_status_id
    FROM public.tb_menu WHERE tenant_id = v_tenant_id AND menu_code = 'CO_WORK_STD_STATUS';

    IF EXISTS (
        SELECT 1 FROM public.tb_menu
        WHERE menu_id = v_status_id
          AND (menu_url IS DISTINCT FROM '/co/work-standard/work-standard-status'
               OR parent_menu_id IS DISTINCT FROM v_parent_id OR use_at <> 'Y')
    ) THEN
        RAISE EXCEPTION 'Existing work-standard status menu path, parent or enabled flag conflicts; review before applying.';
    END IF;

    -- 현황은 조회·엑셀만 가진다. 수정·복사·삭제는 등록 메뉴 권한을 따른다.
    INSERT INTO public.tb_menu_permission (menu_id, permission_id)
    SELECT v_status_id, permission_id FROM public.tb_permission
    WHERE permission_code IN ('READ', 'EXCEL') AND use_at = 'Y'
    ON CONFLICT (menu_id, permission_id) DO NOTHING;

    INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
    SELECT DISTINCT rp.role_id, v_status_id, rp.permission_id
    FROM public.tb_role_menu_permission rp
    JOIN public.tb_menu source ON source.menu_id = rp.menu_id AND source.tenant_id = v_tenant_id
    JOIN public.tb_role r ON r.role_id = rp.role_id AND r.tenant_id = v_tenant_id
    JOIN public.tb_permission p ON p.permission_id = rp.permission_id AND p.use_at = 'Y'
    WHERE source.menu_code = 'CO_WORK_STD_RECIPE' AND source.use_at = 'Y'
      AND p.permission_code IN ('READ', 'EXCEL')
    ON CONFLICT (role_id, menu_id, permission_id) DO NOTHING;

    -- 등록 메뉴에 엑셀 권한이 없던 역할도 품목 메뉴의 조회·엑셀 권한을 이어받는다.
    INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
    SELECT DISTINCT rp.role_id, v_status_id, rp.permission_id
    FROM public.tb_role_menu_permission rp
    JOIN public.tb_menu source ON source.menu_id = rp.menu_id AND source.tenant_id = v_tenant_id
    JOIN public.tb_role r ON r.role_id = rp.role_id AND r.tenant_id = v_tenant_id
    JOIN public.tb_permission p ON p.permission_id = rp.permission_id AND p.use_at = 'Y'
    WHERE source.menu_code = 'CO_MATERIAL' AND source.use_at = 'Y'
      AND p.permission_code IN ('READ', 'EXCEL')
    ON CONFLICT (role_id, menu_id, permission_id) DO NOTHING;
END;
$work_standard_status_menu$;
COMMIT;
