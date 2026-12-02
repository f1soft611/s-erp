package egovframework.let.system.protection;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;
import egovframework.let.system.protection.MenuPermissionGuard.Action;

/** 메뉴 경로(URL) 기준 메뉴 권한 확인 공통 헬퍼({@link MenuPermissionGuard}) 직접 검증. */
class MenuPermissionGuardTest {

    private static final String PATH = "/system/history/changes";

    private SystemMenuService menus;
    private MenuPermissionGuard guard;

    @BeforeEach
    void setUp() throws Exception {
        menus = mock(SystemMenuService.class);
        guard = new MenuPermissionGuard(menus);
    }

    private static LoginVO user(String roleCode) {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setId("hong");
        user.setRoleId(3L);
        user.setRoleCode(roleCode);
        return user;
    }

    private static MenuPermissionVO permission(boolean read, boolean create, boolean update, boolean delete) {
        MenuPermissionVO permission = new MenuPermissionVO();
        permission.setRead(read);
        permission.setCreate(create);
        permission.setUpdate(update);
        permission.setDelete(delete);
        return permission;
    }

    private static MenuTreeNodeVO node(String path, MenuPermissionVO permission, MenuTreeNodeVO... children) {
        MenuTreeNodeVO node = new MenuTreeNodeVO();
        node.setPath(path);
        node.setPermissions(permission);
        List<MenuTreeNodeVO> list = new ArrayList<MenuTreeNodeVO>();
        Collections.addAll(list, children);
        node.setChildren(list);
        return node;
    }

    private void tree(MenuTreeNodeVO... roots) throws Exception {
        MyMenuResponseVO response = new MyMenuResponseVO();
        response.setMenus(new ArrayList<MenuTreeNodeVO>(java.util.Arrays.asList(roots)));
        when(menus.getMyMenuTree(anyLong(), anyString(), any(), any())).thenReturn(response);
    }

    private static void assertStatus(HttpStatus expected, org.junit.jupiter.api.function.Executable call) {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, call);
        assertEquals(expected, ex.getStatus());
    }

    @Test
    void exactPathAndTrailingSlashMatch() throws Exception {
        tree(node(PATH, permission(true, false, false, false)));
        assertDoesNotThrow(() -> guard.require(user("TENANT_USER"), PATH, Action.READ));
        assertDoesNotThrow(() -> guard.require(user("TENANT_USER"), PATH + "/", Action.READ));

        tree(node(PATH + "/", permission(true, false, false, false)));
        assertDoesNotThrow(() -> guard.require(user("TENANT_USER"), PATH, Action.READ));
    }

    @Test
    void nestedChildNodeMatches() throws Exception {
        tree(node("/system", permission(false, false, false, false),
                node("/system/history", permission(false, false, false, false),
                        node(PATH, permission(true, false, false, false)))));
        assertDoesNotThrow(() -> guard.require(user("TENANT_USER"), PATH, Action.READ));
    }

    @Test
    void missingNodeIsDenied() throws Exception {
        tree(node("/other", permission(true, true, true, true)));
        assertStatus(HttpStatus.FORBIDDEN, () -> guard.require(user("TENANT_USER"), PATH, Action.READ));

        MyMenuResponseVO empty = new MyMenuResponseVO();
        when(menus.getMyMenuTree(anyLong(), anyString(), any(), any())).thenReturn(empty);
        assertStatus(HttpStatus.FORBIDDEN, () -> guard.require(user("TENANT_USER"), PATH, Action.READ));
        when(menus.getMyMenuTree(anyLong(), anyString(), any(), any())).thenReturn(null);
        assertStatus(HttpStatus.FORBIDDEN, () -> guard.require(user("TENANT_USER"), PATH, Action.READ));
    }

    @Test
    void nodeWithoutPermissionsIsDenied() throws Exception {
        tree(node(PATH, null));
        assertStatus(HttpStatus.FORBIDDEN, () -> guard.require(user("TENANT_USER"), PATH, Action.READ));
    }

    @Test
    void eachActionMapsToItsOwnPermissionFlag() throws Exception {
        MenuPermissionVO[] only = {
                permission(true, false, false, false),
                permission(false, true, false, false),
                permission(false, false, true, false),
                permission(false, false, false, true) };
        Action[] actions = { Action.READ, Action.CREATE, Action.UPDATE, Action.DELETE };
        for (int granted = 0; granted < only.length; granted++) {
            tree(node(PATH, only[granted]));
            for (int asked = 0; asked < actions.length; asked++) {
                final Action action = actions[asked];
                if (asked == granted) {
                    assertDoesNotThrow(() -> guard.require(user("TENANT_USER"), PATH, action));
                } else {
                    assertStatus(HttpStatus.FORBIDDEN, () -> guard.require(user("TENANT_USER"), PATH, action));
                }
            }
        }
    }

    @Test
    void missingAuthenticationIsUnauthorizedAndNeverLoadsTheTree() throws Exception {
        LoginVO noTenant = user("TENANT_USER");
        noTenant.setTenantId(null);
        LoginVO zeroTenant = user("TENANT_USER");
        zeroTenant.setTenantId(0L);
        LoginVO noId = user("TENANT_USER");
        noId.setId(" ");

        assertStatus(HttpStatus.UNAUTHORIZED, () -> guard.require(null, PATH, Action.READ));
        assertStatus(HttpStatus.UNAUTHORIZED, () -> guard.require(noTenant, PATH, Action.READ));
        assertStatus(HttpStatus.UNAUTHORIZED, () -> guard.require(zeroTenant, PATH, Action.READ));
        assertStatus(HttpStatus.UNAUTHORIZED, () -> guard.require(noId, PATH, Action.READ));
        verify(menus, never()).getMyMenuTree(anyLong(), anyString(), any(), any());
    }

    @Test
    void platformAdminIsNotBypassedBecauseTheGuardOnlyChecksMenuPermissions() throws Exception {
        // 계약: 이 가드는 플랫폼 관리자 판정을 하지 않는다. 권한이 없으면 PLATFORM_ADMIN 도 403.
        tree(node(PATH, permission(false, false, false, false)));
        assertStatus(HttpStatus.FORBIDDEN, () -> guard.require(user("PLATFORM_ADMIN"), PATH, Action.READ));
        verify(menus).getMyMenuTree(eq(1L), eq("hong"), eq(3L), eq("PLATFORM_ADMIN"));
    }

    @Test
    void authorizeLetsPlatformAdminThroughWithoutLoadingTheTree() throws Exception {
        assertEquals(true, guard.authorize(user("PLATFORM_ADMIN"), PATH, Action.UPDATE));
        verify(menus, never()).getMyMenuTree(anyLong(), anyString(), any(), any());
    }

    @Test
    void authorizeChecksMenuPermissionForOthersAndReturnsFalse() throws Exception {
        tree(node(PATH, permission(true, false, true, false)));
        assertEquals(false, guard.authorize(user("TENANT_USER"), PATH, Action.UPDATE));
        assertStatus(HttpStatus.FORBIDDEN, () -> guard.authorize(user("TENANT_USER"), PATH, Action.DELETE));
    }

    @Test
    void authorizeRejectsMissingAuthenticationWith401() throws Exception {
        assertStatus(HttpStatus.UNAUTHORIZED, () -> guard.authorize(null, PATH, Action.READ));
        LoginVO noTenantPlatform = user("PLATFORM_ADMIN");
        noTenantPlatform.setTenantId(null);
        assertStatus(HttpStatus.UNAUTHORIZED, () -> guard.authorize(noTenantPlatform, PATH, Action.READ));
    }
}
