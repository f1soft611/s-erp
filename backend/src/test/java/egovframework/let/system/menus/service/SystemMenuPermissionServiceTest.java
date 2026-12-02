package egovframework.let.system.menus.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.InOrder;

import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.SystemMenuPermissionEntry;
import egovframework.let.system.menus.domain.model.SystemMenuPermissionSaveRequestVO;
import egovframework.let.system.menus.domain.model.SystemMenuSearchConditionVO;
import egovframework.let.system.menus.domain.model.SystemMenuVO;
import egovframework.let.system.menus.domain.repository.SystemMenuDAO;
import egovframework.let.system.menus.service.impl.SystemMenuServiceImpl;
import egovframework.let.system.modules.domain.model.SystemModuleVO;
import egovframework.let.system.modules.service.SystemModuleService;

class SystemMenuPermissionServiceTest {

    private final Long tenantId = 1L;
    private final Long menuId = 11L;

    @Test
    void replaceMenuPermissionsReplacesNormalizedCodesForLeafMenu() throws Exception {
        SystemMenuDAO systemMenuDAO = mock(SystemMenuDAO.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(systemMenuDAO, mock(SystemModuleService.class));
        SystemMenuVO menu = menu(menuId);
        when(systemMenuDAO.selectMenuById(anyMap())).thenReturn(menu);
        when(systemMenuDAO.countChildMenus(anyMap())).thenReturn(0);
        when(systemMenuDAO.countActivePermissionCodes(Arrays.asList("READ", "CREATE"))).thenReturn(2);
        when(systemMenuDAO.selectMenuPermissionCodes(menuId)).thenReturn(Arrays.asList("READ", "CREATE"));

        SystemMenuVO result = service.replaceMenuPermissions(
                tenantId, menuId, request(" READ ", "CREATE", "READ", " "), true);

        assertEquals(Arrays.asList("READ", "CREATE"), result.getPermissionCodes());
        verify(systemMenuDAO).deleteMenuPermissions(menuId);
        verify(systemMenuDAO).insertMenuPermissions(menuId, Arrays.asList("READ", "CREATE"));
    }

    @Test
    void replaceMenuPermissionsRejectsGroupMenu() throws Exception {
        SystemMenuDAO systemMenuDAO = mock(SystemMenuDAO.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(systemMenuDAO, mock(SystemModuleService.class));
        when(systemMenuDAO.selectMenuById(anyMap())).thenReturn(menu(menuId));
        when(systemMenuDAO.countChildMenus(anyMap())).thenReturn(1);

        IllegalArgumentException exception = assertThrows(IllegalArgumentException.class,
                () -> service.replaceMenuPermissions(tenantId, menuId, request("READ"), true));

        assertEquals("하위 메뉴가 있는 메뉴에는 버튼 권한을 설정할 수 없습니다.", exception.getMessage());
    }

    @Test
    void replaceMenuPermissionsRejectsUnknownOrInactiveCodes() throws Exception {
        SystemMenuDAO systemMenuDAO = mock(SystemMenuDAO.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(systemMenuDAO, mock(SystemModuleService.class));
        when(systemMenuDAO.selectMenuById(anyMap())).thenReturn(menu(menuId));
        when(systemMenuDAO.countChildMenus(anyMap())).thenReturn(0);
        when(systemMenuDAO.countActivePermissionCodes(Arrays.asList("READ", "UNKNOWN"))).thenReturn(1);

        assertThrows(IllegalArgumentException.class,
                () -> service.replaceMenuPermissions(tenantId, menuId, request("READ", "UNKNOWN"), true));
    }

        @Test
        void replaceMenuPermissionsRejectsInactiveCodeWithoutChangingMappings() throws Exception {
        SystemMenuDAO systemMenuDAO = mock(SystemMenuDAO.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(systemMenuDAO, mock(SystemModuleService.class));
        when(systemMenuDAO.selectMenuById(anyMap())).thenReturn(menu(menuId));
        when(systemMenuDAO.countChildMenus(anyMap())).thenReturn(0);
        when(systemMenuDAO.countActivePermissionCodes(Arrays.asList("READ", "INACTIVE"))).thenReturn(1);

        assertThrows(IllegalArgumentException.class,
            () -> service.replaceMenuPermissions(tenantId, menuId, request("READ", "INACTIVE", "READ"), true));

        verify(systemMenuDAO, never()).deleteMenuPermissions(menuId);
        verify(systemMenuDAO, never()).insertMenuPermissions(
            org.mockito.ArgumentMatchers.anyLong(), org.mockito.ArgumentMatchers.anyList());
        }

    @Test
    void listMenusUsesOneBulkPermissionQueryAndPopulatesCodesInDaoOrder() throws Exception {
        SystemMenuDAO systemMenuDAO = mock(SystemMenuDAO.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(systemMenuDAO, mock(SystemModuleService.class));
        SystemMenuVO firstMenu = menu(menuId);
        SystemMenuVO secondMenu = menu(12L);
        when(systemMenuDAO.selectMenuList(org.mockito.ArgumentMatchers.any(SystemMenuSearchConditionVO.class)))
            .thenReturn(Arrays.asList(firstMenu, secondMenu));
        when(systemMenuDAO.selectMenuPermissionCodeRows(
                org.mockito.ArgumentMatchers.any(SystemMenuSearchConditionVO.class)))
                .thenReturn(Arrays.asList(
                    permissionCodeRow(menuId, "READ"),
                    permissionCodeRow(menuId, "EXCEL"),
                    permissionCodeRow(12L, "CREATE")));

        List<SystemMenuVO> result = service.listMenus(tenantId, 2L, false);

        verify(systemMenuDAO).selectMenuList(argThat(condition -> tenantId.equals(condition.getTenantId())
            && Long.valueOf(2L).equals(condition.getModuleId())));
        verify(systemMenuDAO, times(1)).selectMenuPermissionCodeRows(argThat(condition -> tenantId.equals(condition.getTenantId())
            && Long.valueOf(2L).equals(condition.getModuleId())));
        verify(systemMenuDAO, never()).selectMenuPermissionCodes(org.mockito.ArgumentMatchers.anyLong());
        assertEquals(Arrays.asList("READ", "EXCEL"), result.get(0).getPermissionCodes());
        assertEquals(Collections.singletonList("CREATE"), result.get(1).getPermissionCodes());
    }

    @Test
    void listMenusWithRoleIdLoadsRoleSpecificPermissionCodesAndEnabledState() throws Exception {
        SystemMenuDAO systemMenuDAO = mock(SystemMenuDAO.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(systemMenuDAO, mock(SystemModuleService.class));
        SystemMenuVO firstMenu = menu(menuId);
        when(systemMenuDAO.selectMenuList(org.mockito.ArgumentMatchers.any(SystemMenuSearchConditionVO.class)))
            .thenReturn(Collections.singletonList(firstMenu));
        when(systemMenuDAO.selectRoleMenuPermissionCodeRows(
                org.mockito.ArgumentMatchers.any(SystemMenuSearchConditionVO.class)))
                .thenReturn(Arrays.asList(
                    permissionCodeRow(menuId, "READ"),
                    permissionCodeRow(menuId, "CREATE")));

        List<SystemMenuVO> result = service.listMenus(tenantId, 2L, 7L, false);

        verify(systemMenuDAO).selectRoleMenuPermissionCodeRows(argThat(condition -> tenantId.equals(condition.getTenantId())
            && Long.valueOf(2L).equals(condition.getModuleId())
            && Long.valueOf(7L).equals(condition.getRoleId())));
        assertEquals(Arrays.asList("READ", "CREATE"), result.get(0).getPermissionCodes());
        assertEquals("Y", result.get(0).getUseAt());
    }

    @Test
    void replaceRoleMenuPermissionsPersistsSelectedRoleMappings() throws Exception {
        SystemMenuDAO systemMenuDAO = mock(SystemMenuDAO.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(systemMenuDAO, mock(SystemModuleService.class));
        SystemMenuVO menu = menu(menuId);
        menu.setModuleId(2L);
        when(systemMenuDAO.selectMenuById(anyMap())).thenReturn(menu);
        when(systemMenuDAO.countActivePermissionCodes(Arrays.asList("READ", "CREATE"))).thenReturn(2);

        service.replaceRoleMenuPermissions(tenantId, 7L, Arrays.asList(
            new SystemMenuPermissionEntry("READ", "CREATE", true)
        ), true);

        verify(systemMenuDAO).deleteRoleMenuPermissions(7L, menuId, false);
        verify(systemMenuDAO).insertRoleMenuPermissions(7L, menuId, Arrays.asList("READ", "CREATE"));
    }

    @Test
    void myMenuTreeUsesSavedMenuPermissionsAndDescription() throws Exception {
        SystemMenuDAO systemMenuDAO = mock(SystemMenuDAO.class);
        SystemModuleService systemModuleService = mock(SystemModuleService.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(systemMenuDAO, systemModuleService);
        SystemModuleVO module = new SystemModuleVO();
        module.setModuleId(2L);
        module.setModuleNm("환경설정");
        module.setModuleUrl("/settings");
        module.setUseAt("Y");
        SystemMenuVO menu = menu(menuId);
        menu.setModuleId(2L);
        menu.setMenuNm("메뉴관리");
        menu.setMenuDc("저장된 메뉴 설명");
        menu.setMenuUrl("/settings/system/menus");
        when(systemModuleService.listModules(tenantId)).thenReturn(Collections.singletonList(module));
        when(systemMenuDAO.selectActiveMenusForTenant(tenantId)).thenReturn(Collections.singletonList(menu));
        when(systemMenuDAO.selectTenantDeliveryPlanMode(tenantId)).thenReturn("MANUAL");
        when(systemMenuDAO.selectMenuPermissionCodeRows(
                org.mockito.ArgumentMatchers.any(SystemMenuSearchConditionVO.class)))
                .thenReturn(Arrays.asList(
                    permissionCodeRow(menuId, "READ"),
                    permissionCodeRow(menuId, "CREATE"),
                    permissionCodeRow(menuId, "UPDATE"),
                    permissionCodeRow(menuId, "DELETE")));

        MyMenuResponseVO response = service.getMyMenuTree(tenantId, "admin", "TENANT_ADMIN");
        MenuTreeNodeVO node = response.getMenus().get(0).getChildren().get(0);

        assertEquals("저장된 메뉴 설명", node.getDescription());
        assertEquals(true, node.getPermissions().isRead());
        assertEquals(true, node.getPermissions().isCreate());
        assertEquals(true, node.getPermissions().isUpdate());
        assertEquals(true, node.getPermissions().isDelete());
        assertEquals(false, node.getPermissions().isExcel());
        assertEquals("MANUAL", response.getDeliveryPlanMode());
    }

    @Test
    void myMenuTreeUsesRoleScopedPermissionsWhenRoleIdIsAvailable() throws Exception {
        SystemMenuDAO systemMenuDAO = mock(SystemMenuDAO.class);
        SystemModuleService systemModuleService = mock(SystemModuleService.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(systemMenuDAO, systemModuleService);

        SystemModuleVO module = new SystemModuleVO();
        module.setModuleId(2L);
        module.setModuleNm("환경설정");
        module.setModuleUrl("/settings");
        module.setUseAt("Y");

        SystemMenuVO parentMenu = menu(3L);
        parentMenu.setModuleId(2L);
        parentMenu.setMenuNm("시스템 관리");
        parentMenu.setMenuDc("시스템 관리");
        parentMenu.setMenuUrl("/settings/system");
        parentMenu.setParentMenuId(null);

        SystemMenuVO leafMenu = menu(9L);
        leafMenu.setModuleId(2L);
        leafMenu.setMenuNm("모듈관리");
        leafMenu.setMenuDc("모듈 관리");
        leafMenu.setMenuUrl("/settings/system/modules");
        leafMenu.setParentMenuId(parentMenu.getMenuId());

        when(systemModuleService.listModules(tenantId)).thenReturn(Collections.singletonList(module));
        when(systemMenuDAO.selectActiveMenusForTenant(tenantId)).thenReturn(Arrays.asList(parentMenu, leafMenu));
        when(systemMenuDAO.selectTenantDeliveryPlanMode(tenantId)).thenReturn("MANUAL");
        when(systemMenuDAO.selectRoleMenuPermissionCodeRows(
                org.mockito.ArgumentMatchers.any(SystemMenuSearchConditionVO.class)))
                .thenReturn(Collections.singletonList(permissionCodeRow(leafMenu.getMenuId(), "READ")));

        MyMenuResponseVO response = service.getMyMenuTree(tenantId, "admin", 7L, "PLATFORM_ADMIN");

        assertEquals(true, response.getMenus().get(0).getChildren().get(0).getChildren().get(0).getPermissions().isRead());
        assertEquals(false, response.getMenus().get(0).getChildren().get(0).getChildren().get(0).getPermissions().isCreate());
        verify(systemMenuDAO).selectRoleMenuPermissionCodeRows(argThat(condition ->
                tenantId.equals(condition.getTenantId())
                        && Long.valueOf(7L).equals(condition.getRoleId())
                        && "Y".equalsIgnoreCase(condition.getUseAt())));
    }

    @Test
    void myMenuTreeUsesUnionOfAllAssignedUserRolesWhenMultipleRolePermissionsExist() throws Exception {
        SystemMenuDAO systemMenuDAO = mock(SystemMenuDAO.class);
        SystemModuleService systemModuleService = mock(SystemModuleService.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(systemMenuDAO, systemModuleService);

        SystemModuleVO module = new SystemModuleVO();
        module.setModuleId(2L);
        module.setModuleNm("환경설정");
        module.setModuleUrl("/settings");
        module.setUseAt("Y");

        SystemMenuVO parentMenu = menu(3L);
        parentMenu.setModuleId(2L);
        parentMenu.setMenuNm("시스템 관리");
        parentMenu.setMenuDc("시스템 관리");
        parentMenu.setMenuUrl("/settings/system");
        parentMenu.setParentMenuId(null);

        SystemMenuVO leafMenu = menu(9L);
        leafMenu.setModuleId(2L);
        leafMenu.setMenuNm("모듈관리");
        leafMenu.setMenuDc("모듈 관리");
        leafMenu.setMenuUrl("/settings/system/modules");
        leafMenu.setParentMenuId(parentMenu.getMenuId());

        when(systemModuleService.listModules(tenantId)).thenReturn(Collections.singletonList(module));
        when(systemMenuDAO.selectActiveMenusForTenant(tenantId)).thenReturn(Arrays.asList(parentMenu, leafMenu));
        when(systemMenuDAO.selectTenantDeliveryPlanMode(tenantId)).thenReturn("MANUAL");
        when(systemMenuDAO.selectRoleIdsByUserAccount(tenantId, "admin")).thenReturn(Arrays.asList(7L, 9L));
        when(systemMenuDAO.selectRoleMenuPermissionCodeRows(org.mockito.ArgumentMatchers.any(SystemMenuSearchConditionVO.class)))
                .thenAnswer(invocation -> {
                    SystemMenuSearchConditionVO condition = invocation.getArgument(0);
                    Long roleId = condition.getRoleId();
                    if (Long.valueOf(7L).equals(roleId)) {
                        return Collections.singletonList(permissionCodeRow(leafMenu.getMenuId(), "READ"));
                    }
                    if (Long.valueOf(9L).equals(roleId)) {
                        return Collections.singletonList(permissionCodeRow(leafMenu.getMenuId(), "DELETE"));
                    }
                    return Collections.emptyList();
                });

        MyMenuResponseVO response = service.getMyMenuTree(tenantId, "admin", 7L, "PLATFORM_ADMIN");

        assertEquals(true, response.getMenus().get(0).getChildren().get(0).getChildren().get(0).getPermissions().isRead());
        assertEquals(true, response.getMenus().get(0).getChildren().get(0).getChildren().get(0).getPermissions().isDelete());
        assertEquals(false, response.getMenus().get(0).getChildren().get(0).getChildren().get(0).getPermissions().isCreate());
    }

    @Test
    void autoTenantReceivesAuthorizedDeliveryPlanMenus() throws Exception {
        SystemMenuDAO dao = mock(SystemMenuDAO.class);
        SystemModuleService modules = mock(SystemModuleService.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(dao, modules);
        SystemModuleVO sales = new SystemModuleVO();
        sales.setModuleId(3L);
        sales.setModuleNm("영업관리");
        sales.setModuleUrl("/sales");
        sales.setUseAt("Y");
        SystemMenuVO plan = menu(31L);
        plan.setModuleId(3L);
        plan.setMenuNm("납품계획");
        plan.setMenuUrl("/sales/delivery-plan");
        SystemMenuVO planCreate = menu(32L);
        planCreate.setModuleId(3L);
        planCreate.setParentMenuId(31L);
        planCreate.setMenuUrl("/sales/delivery-plan/delivery-plan-create");
        when(modules.listModules(tenantId)).thenReturn(Collections.singletonList(sales));
        when(dao.selectActiveMenusForTenant(tenantId)).thenReturn(Arrays.asList(plan, planCreate));
        when(dao.selectTenantDeliveryPlanMode(tenantId)).thenReturn("AUTO");
        when(dao.selectMenuPermissionCodeRows(org.mockito.ArgumentMatchers.any(SystemMenuSearchConditionVO.class)))
                .thenReturn(Arrays.asList(
                        permissionCodeRow(31L, "READ"),
                        permissionCodeRow(32L, "READ")));

        MyMenuResponseVO response = service.getMyMenuTree(tenantId, "admin", "TENANT_ADMIN");

        assertEquals("AUTO", response.getDeliveryPlanMode());
        assertEquals(1, response.getMenus().get(0).getChildren().size());
        assertEquals(31L, response.getMenus().get(0).getChildren().get(0).getMenuId());
        assertEquals(1, response.getMenus().get(0).getChildren().get(0).getChildren().size());
        assertEquals(32L, response.getMenus().get(0).getChildren().get(0).getChildren().get(0).getMenuId());
    }

    @Test
    void policiesMenuFollowsPermissionsForNonPlatform() throws Exception {
        // 정책 메뉴 플랫폼 전용 특례는 제거되었다: 권한이 부여된 모든 역할이 볼 수 있다.
        for (String roleCode : new String[] { "TENANT_ADMIN", "ADMIN", "TENANT_USER", null, "PLATFORM_ADMIN" }) {
            List<MenuTreeNodeVO> children = settingsChildren(roleCode, "/settings/system/policies/",
                    Arrays.asList(4L, 5L));
            assertEquals(true, hasMenu(children, 5L), "granted policies menu, role " + roleCode);
            assertEquals(true, hasMenu(children, 4L));
        }
        // 권한이 없으면 일반 규칙대로 READ 권한이 없는 노드로 내려간다(특례 없음).
        List<MenuTreeNodeVO> ungranted = settingsChildren("TENANT_ADMIN", "/settings/system/policies/",
                Collections.singletonList(4L));
        MenuTreeNodeVO policies = null;
        for (MenuTreeNodeVO node : ungranted) {
            if (Long.valueOf(5L).equals(node.getMenuId())) {
                policies = node;
            }
        }
        org.junit.jupiter.api.Assertions.assertNotNull(policies, "policies node must exist in the tree");
        org.junit.jupiter.api.Assertions.assertNotNull(policies.getPermissions());
        assertEquals(false, policies.getPermissions().isRead());
    }

    @Test
    void nonPlatformTreeExcludesPlatformOnlyFlaggedMenu() throws Exception {
        for (String roleCode : new String[] { "TENANT_ADMIN", "ADMIN", "TENANT_USER", "platform_admin", null }) {
            List<MenuTreeNodeVO> children = settingsChildren(roleCode, "/settings/system/modules", "Y",
                    Arrays.asList(4L, 5L));
            assertEquals(false, hasMenu(children, 5L), "role " + roleCode);
            assertEquals(true, hasMenu(children, 4L));
        }
    }

    @Test
    void platformTreeIncludesPlatformOnlyFlaggedMenu() throws Exception {
        for (String roleCode : new String[] { "PLATFORM_ADMIN", " PLATFORM_ADMIN " }) {
            List<MenuTreeNodeVO> children = settingsChildren(roleCode, "/settings/system/modules", "Y",
                    Arrays.asList(4L, 5L));
            assertEquals(true, hasMenu(children, 5L), "role " + roleCode);
        }
    }

    @Test
    void nonFlaggedMenuWithModulesLikeUrlIsNotExcluded() throws Exception {
        List<MenuTreeNodeVO> children = settingsChildren("TENANT_ADMIN", "/settings/system/modules", "N",
                Arrays.asList(4L, 5L));
        assertEquals(true, hasMenu(children, 5L));
    }

    @Test
    void nonPlatformTreeExcludesPlatformOnlyModuleAndItsMenus() throws Exception {
        for (String roleCode : new String[] { "TENANT_ADMIN", "ADMIN", null }) {
            MyMenuResponseVO response = twoModuleTree(roleCode);
            assertEquals(1, response.getMenus().size(), "role " + roleCode);
            assertEquals(2L, response.getMenus().get(0).getMenuId());
            assertEquals(false, hasMenu(response.getMenus().get(0).getChildren(), 7L));
        }
    }

    @Test
    void platformTreeKeepsPlatformOnlyModule() throws Exception {
        MyMenuResponseVO response = twoModuleTree("PLATFORM_ADMIN");
        assertEquals(2, response.getMenus().size());
        assertEquals(true, hasMenu(response.getMenus(), 20L));
    }

    /** 일반 모듈(2)과 platformOnlyAt='Y' 모듈(20, 메뉴 7 소속)을 가진 트리. */
    private MyMenuResponseVO twoModuleTree(String roleCode) throws Exception {
        SystemMenuDAO dao = mock(SystemMenuDAO.class);
        SystemModuleService modules = mock(SystemModuleService.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(dao, modules);
        SystemModuleVO normal = new SystemModuleVO();
        normal.setModuleId(2L);
        normal.setModuleNm("일반");
        normal.setModuleUrl("/normal");
        normal.setUseAt("Y");
        normal.setPlatformOnlyAt("N");
        SystemModuleVO platformOnly = new SystemModuleVO();
        platformOnly.setModuleId(20L);
        platformOnly.setModuleNm("플랫폼");
        platformOnly.setModuleUrl("/platform");
        platformOnly.setUseAt("Y");
        platformOnly.setPlatformOnlyAt("Y");
        SystemMenuVO normalMenu = menu(6L);
        normalMenu.setModuleId(2L);
        normalMenu.setMenuUrl("/normal/a");
        SystemMenuVO platformMenu = menu(7L);
        platformMenu.setModuleId(20L);
        platformMenu.setMenuUrl("/platform/a");
        when(modules.listModules(tenantId)).thenReturn(Arrays.asList(normal, platformOnly));
        when(dao.selectActiveMenusForTenant(tenantId)).thenReturn(Arrays.asList(normalMenu, platformMenu));
        when(dao.selectTenantDeliveryPlanMode(tenantId)).thenReturn("MANUAL");
        when(dao.selectMenuPermissionCodeRows(org.mockito.ArgumentMatchers.any(SystemMenuSearchConditionVO.class)))
                .thenReturn(Arrays.asList(permissionCodeRow(6L, "READ"), permissionCodeRow(7L, "READ")));
        return service.getMyMenuTree(tenantId, "user", roleCode);
    }

    private boolean hasMenu(List<MenuTreeNodeVO> nodes, Long id) {
        return nodes.stream().anyMatch(node -> id.equals(node.getMenuId()));
    }

    /** 시스템관리(3) 아래에 roles(4)와 대상 메뉴(5, targetUrl)를 두고 grantedMenuIds에 READ를 부여한 트리의 시스템관리 자식 노드. */
    private List<MenuTreeNodeVO> settingsChildren(String roleCode, String targetUrl, List<Long> grantedMenuIds)
            throws Exception {
        return settingsChildren(roleCode, targetUrl, "N", grantedMenuIds);
    }

    private List<MenuTreeNodeVO> settingsChildren(String roleCode, String targetUrl, String platformOnlyAt,
            List<Long> grantedMenuIds)
            throws Exception {
        SystemMenuDAO dao = mock(SystemMenuDAO.class);
        SystemModuleService modules = mock(SystemModuleService.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(dao, modules);
        SystemModuleVO settings = new SystemModuleVO();
        settings.setModuleId(2L);
        settings.setModuleNm("환경설정");
        settings.setModuleUrl("/settings");
        settings.setUseAt("Y");
        SystemMenuVO system = menu(3L);
        system.setModuleId(2L);
        system.setMenuUrl("/settings/system");
        SystemMenuVO roles = menu(4L);
        roles.setModuleId(2L);
        roles.setParentMenuId(3L);
        roles.setMenuUrl("/settings/system/roles");
        SystemMenuVO target = menu(5L);
        target.setModuleId(2L);
        target.setParentMenuId(3L);
        target.setMenuUrl(targetUrl);
        target.setPlatformOnlyAt(platformOnlyAt);
        List<Map<String, Object>> rows = new java.util.ArrayList<>();
        for (Long id : grantedMenuIds) {
            rows.add(permissionCodeRow(id, "READ"));
        }
        when(modules.listModules(tenantId)).thenReturn(Collections.singletonList(settings));
        when(dao.selectActiveMenusForTenant(tenantId)).thenReturn(Arrays.asList(system, roles, target));
        when(dao.selectTenantDeliveryPlanMode(tenantId)).thenReturn("MANUAL");
        when(dao.selectMenuPermissionCodeRows(org.mockito.ArgumentMatchers.any(SystemMenuSearchConditionVO.class)))
                .thenReturn(rows);

        MyMenuResponseVO response = service.getMyMenuTree(tenantId, "user", roleCode);
        return response.getMenus().get(0).getChildren().get(0).getChildren();
    }

    @Test
    void deleteMenuDeletesPermissionMappingsBeforeMenu() throws Exception {
        SystemMenuDAO systemMenuDAO = mock(SystemMenuDAO.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(systemMenuDAO, mock(SystemModuleService.class));
        when(systemMenuDAO.selectMenuById(anyMap())).thenReturn(menu(menuId));
        when(systemMenuDAO.countChildMenus(anyMap())).thenReturn(0);

        service.deleteMenu(tenantId, menuId);

        InOrder inOrder = inOrder(systemMenuDAO);
        inOrder.verify(systemMenuDAO).deleteMenuPermissions(menuId);
        inOrder.verify(systemMenuDAO).deleteMenu(anyMap());
    }

    @Test
    void deleteMenuRejectsMenuLinkedToBoardTypeWithoutTouchingData() throws Exception {
        SystemMenuDAO systemMenuDAO = mock(SystemMenuDAO.class);
        SystemMenuServiceImpl service = new SystemMenuServiceImpl(systemMenuDAO, mock(SystemModuleService.class));
        when(systemMenuDAO.selectMenuById(anyMap())).thenReturn(menu(menuId));
        when(systemMenuDAO.countChildMenus(anyMap())).thenReturn(0);
        when(systemMenuDAO.countBoardTypes(menuId)).thenReturn(1);

        assertThrows(IllegalArgumentException.class, () -> service.deleteMenu(tenantId, menuId));

        org.mockito.Mockito.verify(systemMenuDAO, org.mockito.Mockito.never()).deleteMenuPermissions(menuId);
        org.mockito.Mockito.verify(systemMenuDAO, org.mockito.Mockito.never()).deleteMenu(anyMap());
    }

    private SystemMenuPermissionSaveRequestVO request(String... codes) {
        SystemMenuPermissionSaveRequestVO request = new SystemMenuPermissionSaveRequestVO();
        request.setPermissionCodes(Arrays.asList(codes));
        return request;
    }

    private SystemMenuVO menu(Long id) {
        SystemMenuVO menu = new SystemMenuVO();
        menu.setMenuId(id);
        return menu;
    }

    private Map<String, Object> permissionCodeRow(Long menuId, String permissionCode) {
        Map<String, Object> row = new HashMap<>();
        row.put("menuId", menuId);
        row.put("permissionCode", permissionCode);
        return row;
    }
}
