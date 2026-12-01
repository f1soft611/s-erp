package egovframework.let.system.history.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

class SystemHistoryAccessGuardTest {

    private final SystemMenuService menus = mock(SystemMenuService.class);
    private final SystemHistoryAccessGuard guard = new SystemHistoryAccessGuard(menus);

    private LoginVO user() {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setId("u1");
        user.setRoleId(5L);
        user.setRoleCode("TENANT_USER");
        return user;
    }

    private MenuTreeNodeVO node(String path, boolean read, MenuTreeNodeVO... children) {
        MenuTreeNodeVO node = new MenuTreeNodeVO();
        node.setPath(path);
        MenuPermissionVO permission = new MenuPermissionVO();
        permission.setRead(read);
        node.setPermissions(permission);
        node.setChildren(Arrays.asList(children));
        return node;
    }

    private void tree(boolean historyRead, String historyPath) throws Exception {
        MyMenuResponseVO response = new MyMenuResponseVO();
        response.setMenus(Collections.singletonList(node("/settings", true,
                node("/settings/system", true, node(historyPath, historyRead)))));
        when(menus.getMyMenuTree(anyLong(), anyString(), any(), any())).thenReturn(response);
    }

    @Test
    void denies403WhenNoReadPermission() throws Exception {
        tree(false, "/settings/system/history");
        assertThatThrownBy(() -> guard.requireRead(user())).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void denies403WhenMenuMissing() throws Exception {
        tree(true, "/settings/system/policies");
        assertThatThrownBy(() -> guard.requireRead(user())).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void denies401WhenNoUser() {
        assertThatThrownBy(() -> guard.requireRead(null)).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
        LoginVO noTenant = user();
        noTenant.setTenantId(null);
        assertThatThrownBy(() -> guard.requireRead(noTenant)).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
        LoginVO noId = user();
        noId.setId(" ");
        assertThatThrownBy(() -> guard.requireRead(noId)).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    void allowsWhenReadPermissionPresent() throws Exception {
        tree(true, "/settings/system/history/");
        assertThatCode(() -> guard.requireRead(user())).doesNotThrowAnyException();
        verify(menus).getMyMenuTree(eq(1L), eq("u1"), eq(5L), eq("TENANT_USER"));
    }

    @Test
    void checksReadPermissionOfGivenMenuPath() throws Exception {
        MyMenuResponseVO response = new MyMenuResponseVO();
        response.setMenus(Collections.singletonList(node("/sales", true,
                node("/sales/order", true, node("/sales/order/status", true), node("/sales/order/create", false)))));
        when(menus.getMyMenuTree(anyLong(), anyString(), any(), any())).thenReturn(response);

        assertThatCode(() -> guard.requireRead(user(), "/sales/order/status")).doesNotThrowAnyException();
        assertThatThrownBy(() -> guard.requireRead(user(), "/sales/order/create"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
        assertThatThrownBy(() -> guard.requireRead(user(), "/settings/system/history"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
        assertThatThrownBy(() -> guard.requireRead(null, "/sales/order/status"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    void propagatesMenuLookupFailure() throws Exception {
        when(menus.getMyMenuTree(anyLong(), anyString(), any(), any())).thenThrow(new IllegalStateException("db"));
        assertThatThrownBy(() -> guard.requireRead(user())).isInstanceOf(IllegalStateException.class);
    }
}
