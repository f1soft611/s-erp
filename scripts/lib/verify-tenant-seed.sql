-- V2 적용 결과 확인(사양 20261229_009 §3). 하나라도 어긋나면 예외로 중단한다.
DO $check$
DECLARE
    bad text;
BEGIN
    WITH c(name, ok) AS (
        SELECT '플랫폼 관리 메뉴 없음', NOT EXISTS (SELECT 1 FROM public.tb_menu WHERE menu_code IN ('ST_PLATFORM', 'ST_TENANT'))
        UNION ALL SELECT '역할 3개', (SELECT string_agg(role_code, ',' ORDER BY role_code) FROM public.tb_role) = 'ADMIN,DEFAULT_USER,PLATFORM_ADMIN'
        UNION ALL SELECT '플랫폼 전용 메뉴 권한은 PLATFORM_ADMIN만', NOT EXISTS (
            SELECT 1 FROM public.tb_role_menu_permission g JOIN public.tb_menu m USING (menu_id) JOIN public.tb_role r USING (role_id)
             WHERE m.platform_only_at = 'Y' AND r.role_code <> 'PLATFORM_ADMIN')
        UNION ALL SELECT 'PLATFORM_ADMIN은 모든 메뉴 조회', NOT EXISTS (
            SELECT 1 FROM public.tb_menu m WHERE NOT EXISTS (
                SELECT 1 FROM public.tb_role_menu_permission g JOIN public.tb_role r USING (role_id) JOIN public.tb_permission p USING (permission_id)
                 WHERE g.menu_id = m.menu_id AND r.role_code = 'PLATFORM_ADMIN' AND p.permission_code = 'READ'))
        UNION ALL SELECT 'ADMIN은 플랫폼 전용 외 모든 메뉴 조회', NOT EXISTS (
            SELECT 1 FROM public.tb_menu m WHERE m.platform_only_at <> 'Y' AND NOT EXISTS (
                SELECT 1 FROM public.tb_role_menu_permission g JOIN public.tb_role r USING (role_id) JOIN public.tb_permission p USING (permission_id)
                 WHERE g.menu_id = m.menu_id AND r.role_code = 'ADMIN' AND p.permission_code = 'READ'))
        UNION ALL SELECT 'DEFAULT_USER 권한 있음', EXISTS (
            SELECT 1 FROM public.tb_role_menu_permission g JOIN public.tb_role r USING (role_id) WHERE r.role_code = 'DEFAULT_USER')
        UNION ALL SELECT 'DEFAULT_USER는 그룹웨어만', NOT EXISTS (
            SELECT 1 FROM public.tb_role_menu_permission g JOIN public.tb_role r USING (role_id)
              JOIN public.tb_menu m ON m.menu_id = g.menu_id JOIN public.tb_module d ON d.module_id = m.module_id
             WHERE r.role_code = 'DEFAULT_USER' AND d.module_code <> 'GROUPWARE')
        UNION ALL SELECT '공통코드는 사용 중인 것만', NOT EXISTS (SELECT 1 FROM public.tb_common_code_item WHERE use_at <> 'Y')
            AND NOT EXISTS (SELECT 1 FROM public.tb_common_code_group WHERE use_at <> 'Y')
        UNION ALL SELECT '메뉴 상하위 연결', (SELECT count(*) FROM public.tb_menu WHERE parent_menu_id IS NOT NULL) > 0
        UNION ALL SELECT '공통코드 있음', EXISTS (SELECT 1 FROM public.tb_common_code_item)
        UNION ALL SELECT '시스템 정책 있음', EXISTS (SELECT 1 FROM public.tb_system_policy)
        UNION ALL SELECT '거래처 시스템 분류 5건', (SELECT string_agg(system_code, ',' ORDER BY sort_seq) FROM public.tb_cls_partner
             WHERE partner_cls_lvl = 1 AND use_at = 'Y') = 'HQ,BRANCH,PURCHASE,SALES,BOTH'
        UNION ALL SELECT '게시판 3종', (SELECT count(*) FROM public.tb_board_type) = 3
        UNION ALL SELECT '채번 시작값 1', (SELECT bool_and(next_id = 1) AND count(*) > 0 FROM public.ids)
        UNION ALL SELECT '사용자·계정·부서 없음', NOT EXISTS (SELECT 1 FROM public.tb_user)
            AND NOT EXISTS (SELECT 1 FROM public.tb_login_account) AND NOT EXISTS (SELECT 1 FROM public.tb_department)
    )
    SELECT string_agg(name, ' / ') INTO bad FROM c WHERE ok IS NOT TRUE;
    IF bad IS NOT NULL THEN
        RAISE EXCEPTION '확인 실패: %', bad;
    END IF;
END
$check$;
SELECT 'menus=' || (SELECT count(*) FROM public.tb_menu) || ' modules=' || (SELECT count(*) FROM public.tb_module)
    || ' code_groups=' || (SELECT count(*) FROM public.tb_common_code_group) || ' code_items=' || (SELECT count(*) FROM public.tb_common_code_item)
    || ' policies=' || (SELECT count(*) FROM public.tb_system_policy) || ' grants=' || (SELECT count(*) FROM public.tb_role_menu_permission);
