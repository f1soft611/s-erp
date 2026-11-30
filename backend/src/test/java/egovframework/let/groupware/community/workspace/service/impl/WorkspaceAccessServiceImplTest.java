package egovframework.let.groupware.community.workspace.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

class WorkspaceAccessServiceImplTest {

    private final WorkspaceDAO dao = mock(WorkspaceDAO.class);
    private final SystemMenuService menuService = mock(SystemMenuService.class);
    private final WorkspaceAccessServiceImpl service = new WorkspaceAccessServiceImpl(dao, menuService);

    private LoginVO user() {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setId("login1");
        user.setName("사용자");
        user.setRoleCode("ROLE");
        return user;
    }

    private void menu(MenuPermissionVO permission) throws Exception {
        MenuTreeNodeVO node = new MenuTreeNodeVO();
        node.setPath("/groupware/community/workspace");
        node.setPermissions(permission);
        MyMenuResponseVO tree = new MyMenuResponseVO();
        tree.setMenus(Collections.singletonList(node));
        when(menuService.getMyMenuTree(any(), any(), any(), any())).thenReturn(tree);
    }

    @Test
    void menuReadIsRequired() throws Exception {
        menu(new MenuPermissionVO(false, true, true, true));
        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> service.requireMenuPermission(user()));
        assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);

        menu(new MenuPermissionVO(true, false, false, false));
        assertThat(service.requireMenuPermission(user()).isRead()).isTrue();
    }

    @Test
    void missingMenuNodeIsForbiddenAndAnonymousIsUnauthorized() throws Exception {
        when(menuService.getMyMenuTree(any(), any(), any(), any())).thenReturn(new MyMenuResponseVO());
        assertThat(assertThrows(ResponseStatusException.class, () -> service.requireMenuPermission(user())).getStatus())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(assertThrows(ResponseStatusException.class, () -> service.requireMenuPermission(new LoginVO())).getStatus())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void roomLevelSeparatesHiddenRoomFromInsufficientLevel() throws Exception {
        WorkspaceUserVO me = new WorkspaceUserVO();
        me.setUserId(7L);
        me.setDepartmentId(3L);
        when(dao.selectRoomLevelRank(anyMap())).thenReturn(null, 1, 3);

        assertThat(assertThrows(ResponseStatusException.class,
                () -> service.requireRoomLevel(user(), me, 10L, 1, "x")).getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
        ResponseStatusException forbidden = assertThrows(ResponseStatusException.class,
                () -> service.requireRoomLevel(user(), me, 10L, 2, "저장 권한이 없습니다."));
        assertThat(forbidden.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(forbidden.getReason()).isEqualTo("저장 권한이 없습니다.");
        assertThat(service.requireRoomLevel(user(), me, 10L, 3, "x")).isEqualTo(3);
    }

    @Test
    void levelNamesMapBothWays() {
        assertThat(service.levelName(3)).isEqualTo("admin");
        assertThat(service.levelName(2)).isEqualTo("write");
        assertThat(service.levelName(1)).isEqualTo("read");
        assertThat(service.levelRank("admin")).isEqualTo(3);
        assertThat(service.levelRank("read")).isEqualTo(1);
    }

    @Test
    void userContextIsResolvedByTenantAndLoginCode() throws Exception {
        WorkspaceUserVO found = new WorkspaceUserVO();
        found.setUserId(7L);
        Map<String, Object> expected = new HashMap<>();
        expected.put("tenantId", 1L);
        expected.put("loginCode", "login1");
        when(dao.selectUserContext(eq(expected))).thenReturn(found);
        assertThat(service.requireUser(user()).getUserId()).isEqualTo(7L);
    }
}
