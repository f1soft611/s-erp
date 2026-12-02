package egovframework.let.system.menus.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.system.menus.domain.model.SystemMenuPermissionEntry;
import egovframework.let.system.menus.domain.model.SystemMenuSaveRequestVO;
import egovframework.let.system.menus.domain.model.SystemMenuSearchConditionVO;
import egovframework.let.system.menus.domain.model.SystemMenuVO;
import egovframework.let.system.menus.domain.repository.SystemMenuDAO;
import egovframework.let.system.menus.service.impl.SystemMenuServiceImpl;
import egovframework.let.system.modules.domain.model.SystemModuleVO;
import egovframework.let.system.modules.service.SystemModuleService;

/** 플랫폼 전용 모듈·권한 코드 필터와 역할-메뉴 부여 보호(사양 20261201_001 §6.2) 검증. */
class SystemMenuProtectionServiceTest {

    private static final Long TENANT = 1L;
    private static final Long MENU = 11L;

    private SystemMenuDAO dao;
    private SystemMenuServiceImpl service;

    @BeforeEach
    void setUp() {
        dao = mock(SystemMenuDAO.class);
        service = new SystemMenuServiceImpl(dao, mock(SystemModuleService.class));
    }

    @Test
    void nonPlatformMenuListExcludesPlatformOnlyModules() throws Exception {
        when(dao.selectMenuList(any(SystemMenuSearchConditionVO.class)))
                .thenReturn(Collections.<SystemMenuVO>emptyList());
        service.listMenus(TENANT, 2L, true);
        verify(dao).selectMenuList(argThat(c -> c.isExcludePlatformOnly()));
        when(dao.countVisibleRole(anyMap())).thenReturn(1);
        service.listMenus(TENANT, 2L, 7L, true);
        verify(dao).selectRoleMenuPermissionCodeRows(argThat(c -> c.isExcludePlatformOnly()));
    }

    @Test
    void platformAdminMenuListDoesNotExclude() throws Exception {
        when(dao.selectMenuList(any(SystemMenuSearchConditionVO.class)))
                .thenReturn(Collections.<SystemMenuVO>emptyList());
        service.listMenus(TENANT, 2L, false);
        verify(dao).selectMenuList(argThat(c -> !c.isExcludePlatformOnly()));
    }

    @Test
    void nonPlatformMenuListWithProtectedRoleIdIs404() throws Exception {
        when(dao.countVisibleRole(anyMap())).thenReturn(0);

        ResponseStatusException protectedRole = assertThrows(ResponseStatusException.class,
                () -> service.listMenus(TENANT, 2L, 1L, true));

        assertEquals(HttpStatus.NOT_FOUND, protectedRole.getStatus());
        assertEquals("역할을 찾을 수 없습니다.", protectedRole.getReason());
        verify(dao, never()).selectRoleMenuPermissionCodeRows(any(SystemMenuSearchConditionVO.class));
        verify(dao).countVisibleRole(argThat((Map<String, Object> p) -> TENANT.equals(p.get("tenantId"))
                && Long.valueOf(1L).equals(p.get("roleId")) && "PLATFORM_ADMIN".equals(p.get("protectedRoleCode"))));
    }

    @Test
    void platformAdminCanReadProtectedRoleGrants() throws Exception {
        when(dao.selectMenuList(any(SystemMenuSearchConditionVO.class)))
                .thenReturn(Collections.<SystemMenuVO>emptyList());

        service.listMenus(TENANT, 2L, 1L, false);

        verify(dao, never()).countVisibleRole(anyMap());
        verify(dao).selectRoleMenuPermissionCodeRows(argThat(c -> !c.isExcludePlatformOnly()));
    }

    @Test
    void nonPlatformOrdinaryRoleIdListUnchanged() throws Exception {
        when(dao.countVisibleRole(anyMap())).thenReturn(1);
        when(dao.selectMenuList(any(SystemMenuSearchConditionVO.class)))
                .thenReturn(Collections.<SystemMenuVO>emptyList());

        service.listMenus(TENANT, 2L, 7L, true);

        verify(dao).selectRoleMenuPermissionCodeRows(argThat(c -> c.isExcludePlatformOnly()
                && Long.valueOf(7L).equals(c.getRoleId())));
    }

    @Test
    void nonPlatformSaveDeletesOnlyNonPlatformOnlyCodesButPlatformAdminDeletesAll() throws Exception {
        stubMenu();
        when(dao.countActivePermissionCodes(Arrays.asList("READ"))).thenReturn(1);

        service.replaceRoleMenuPermissions(TENANT, 7L, entries("READ"), false);
        verify(dao).deleteRoleMenuPermissions(7L, MENU, true);

        service.replaceRoleMenuPermissions(TENANT, 7L, entries("READ"), true);
        verify(dao).deleteRoleMenuPermissions(7L, MENU, false);
    }

    @Test
    void nonPlatformRoleMenuGrantOfPlatformOnlyModuleMenuRejected() throws Exception {
        stubMenu();
        when(dao.countPlatformOnlyMenu(anyMap())).thenReturn(1);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.replaceRoleMenuPermissions(TENANT, 7L, entries("READ"), false));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        verify(dao, never()).deleteRoleMenuPermissions(anyLong(), anyLong(), anyBoolean());
        verify(dao, never()).insertRoleMenuPermissions(anyLong(), anyLong(), anyList());
    }

    @Test
    void nonPlatformRoleMenuGrantOfPlatformOnlyPermissionCodeRejected() throws Exception {
        stubMenu();
        when(dao.countPlatformOnlyMenu(anyMap())).thenReturn(0);
        when(dao.countPlatformOnlyPermissionCodes(Arrays.asList("READ", "SECRET"))).thenReturn(1);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.replaceRoleMenuPermissions(TENANT, 7L, entries("READ", "SECRET"), false));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        verify(dao, never()).deleteRoleMenuPermissions(anyLong(), anyLong(), anyBoolean());
        verify(dao, never()).insertRoleMenuPermissions(anyLong(), anyLong(), anyList());
    }

    @Test
    void rejectionOfLaterEntryLeavesEarlierEntryUnsaved() throws Exception {
        stubMenu();
        when(dao.countActivePermissionCodes(Arrays.asList("READ"))).thenReturn(1);
        when(dao.countPlatformOnlyMenu(argThat((Map<String, Object> p) -> p != null
                && Long.valueOf(12L).equals(p.get("menuId"))))).thenReturn(1);
        SystemMenuPermissionEntry first = new SystemMenuPermissionEntry(MENU, Arrays.asList("READ"), true);
        SystemMenuPermissionEntry second = new SystemMenuPermissionEntry(12L, Arrays.asList("READ"), true);

        assertThrows(ResponseStatusException.class,
                () -> service.replaceRoleMenuPermissions(TENANT, 7L, Arrays.asList(first, second), false));

        verify(dao, never()).deleteRoleMenuPermissions(anyLong(), anyLong(), anyBoolean());
    }

    @Test
    void platformAdminRoleMenuGrantOfPlatformOnlyAllowed() throws Exception {
        stubMenu();
        when(dao.countActivePermissionCodes(Arrays.asList("READ", "SECRET"))).thenReturn(2);

        service.replaceRoleMenuPermissions(TENANT, 7L, entries("READ", "SECRET"), true);

        verify(dao, never()).countPlatformOnlyMenu(anyMap());
        verify(dao, never()).countPlatformOnlyPermissionCodes(anyList());
        verify(dao).insertRoleMenuPermissions(7L, MENU, Arrays.asList("READ", "SECRET"));
    }

    @Test
    void ordinaryGrantByNonPlatformStillWorks() throws Exception {
        stubMenu();
        when(dao.countActivePermissionCodes(Arrays.asList("READ", "CREATE"))).thenReturn(2);

        service.replaceRoleMenuPermissions(TENANT, 7L, entries("READ", "CREATE"), false);

        verify(dao).deleteRoleMenuPermissions(7L, MENU, true);
        verify(dao).insertRoleMenuPermissions(7L, MENU, Arrays.asList("READ", "CREATE"));
    }

    @Test
    void createMenuStoresPlatformOnlyFlag() throws Exception {
        service = new SystemMenuServiceImpl(dao, stubModules());
        when(dao.insertMenu(anyMap())).thenReturn(MENU);
        stubMenu();

        SystemMenuSaveRequestVO payload = menuPayload();
        payload.setPlatformOnlyAt("Y");
        service.createMenu(TENANT, payload);

        verify(dao).insertMenu(argThat((Map<String, Object> p) -> "Y".equals(p.get("platformOnlyAt"))));
    }

    @Test
    void createMenuDefaultsPlatformOnlyFlagToN() throws Exception {
        service = new SystemMenuServiceImpl(dao, stubModules());
        when(dao.insertMenu(anyMap())).thenReturn(MENU);
        stubMenu();

        service.createMenu(TENANT, menuPayload());

        verify(dao).insertMenu(argThat((Map<String, Object> p) -> "N".equals(p.get("platformOnlyAt"))));
    }

    @Test
    void createMenuRejectsInvalidPlatformOnlyFlag() throws Exception {
        service = new SystemMenuServiceImpl(dao, stubModules());
        SystemMenuSaveRequestVO payload = menuPayload();
        payload.setPlatformOnlyAt("X");

        assertThrows(IllegalArgumentException.class, () -> service.createMenu(TENANT, payload));

        verify(dao, never()).insertMenu(anyMap());
    }

    @Test
    void updateMenuKeepsExistingFlagWhenOmittedAndStoresWhenGiven() throws Exception {
        service = new SystemMenuServiceImpl(dao, stubModules());
        SystemMenuVO existing = new SystemMenuVO();
        existing.setMenuId(MENU);
        existing.setModuleId(2L);
        existing.setPlatformOnlyAt("Y");
        when(dao.selectMenuById(anyMap())).thenReturn(existing);

        service.updateMenu(TENANT, MENU, menuPayload());
        verify(dao).updateMenu(argThat((Map<String, Object> p) -> "Y".equals(p.get("platformOnlyAt"))));

        SystemMenuSaveRequestVO given = menuPayload();
        given.setPlatformOnlyAt("N");
        service.updateMenu(TENANT, MENU, given);
        verify(dao).updateMenu(argThat((Map<String, Object> p) -> "N".equals(p.get("platformOnlyAt"))));
    }

    @Test
    void nonPlatformMenuPermissionSaveAllowsOnlyBasicCodes() throws Exception {
        stubMenu();
        when(dao.countActivePermissionCodes(anyList())).thenAnswer(inv -> ((List<?>) inv.getArgument(0)).size());
        List<String> basic = Arrays.asList("READ", "CREATE", "UPDATE", "DELETE", "EXCEL");

        service.replaceMenuPermissions(TENANT, MENU, permissionPayload(basic), false);
        verify(dao).insertMenuPermissions(MENU, basic);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> service
                .replaceMenuPermissions(TENANT, MENU, permissionPayload(Arrays.asList("READ", "BOARD_VIEW")), false));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        verify(dao).deleteMenuPermissions(MENU);
    }

    @Test
    void nonPlatformMenuPermissionSaveOfPlatformOnlyMenuIsForbidden() throws Exception {
        SystemMenuVO menu = new SystemMenuVO();
        menu.setMenuId(MENU);
        menu.setModuleId(2L);
        menu.setPlatformOnlyAt("Y");
        when(dao.selectMenuById(anyMap())).thenReturn(menu);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> service
                .replaceMenuPermissions(TENANT, MENU, permissionPayload(Arrays.asList("READ")), false));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        verify(dao, never()).deleteMenuPermissions(anyLong());
    }

    @Test
    void platformAdminMenuPermissionSaveAllowsAnyActiveCodeAndPlatformOnlyMenu() throws Exception {
        SystemMenuVO menu = new SystemMenuVO();
        menu.setMenuId(MENU);
        menu.setModuleId(2L);
        menu.setPlatformOnlyAt("Y");
        when(dao.selectMenuById(anyMap())).thenReturn(menu);
        when(dao.countActivePermissionCodes(anyList())).thenReturn(2);

        service.replaceMenuPermissions(TENANT, MENU, permissionPayload(Arrays.asList("READ", "BOARD_VIEW")), true);

        verify(dao).insertMenuPermissions(MENU, Arrays.asList("READ", "BOARD_VIEW"));
    }

    private egovframework.let.system.menus.domain.model.SystemMenuPermissionSaveRequestVO permissionPayload(
            List<String> codes) {
        egovframework.let.system.menus.domain.model.SystemMenuPermissionSaveRequestVO payload =
                new egovframework.let.system.menus.domain.model.SystemMenuPermissionSaveRequestVO();
        payload.setPermissionCodes(codes);
        return payload;
    }

    private SystemModuleService stubModules() throws Exception {
        SystemModuleService modules = mock(SystemModuleService.class);
        SystemModuleVO module = new SystemModuleVO();
        module.setModuleId(2L);
        when(modules.listModules(TENANT)).thenReturn(Collections.singletonList(module));
        when(dao.selectMenuIdByCode(anyMap())).thenReturn(null);
        return modules;
    }

    private SystemMenuSaveRequestVO menuPayload() {
        SystemMenuSaveRequestVO payload = new SystemMenuSaveRequestVO();
        payload.setModuleId(2L);
        payload.setMenuCode("TEST_MENU");
        payload.setMenuNm("테스트");
        return payload;
    }

    private void stubMenu() throws Exception {
        SystemMenuVO menu = new SystemMenuVO();
        menu.setMenuId(MENU);
        menu.setModuleId(2L);
        when(dao.selectMenuById(anyMap())).thenReturn(menu);
    }

    private List<SystemMenuPermissionEntry> entries(String... codes) {
        return Collections.singletonList(new SystemMenuPermissionEntry(MENU, Arrays.asList(codes), true));
    }
}
