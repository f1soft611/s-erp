package egovframework.let.system.protection;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

/** 컨트롤러 테스트용: 지정한 메뉴 경로에 모든 권한(또는 일부)을 부여한 실제 {@link MenuPermissionGuard} 를 만든다. */
public final class MenuGrantTestSupport {

    private MenuGrantTestSupport() {
    }

    /** 경로마다 READ/CREATE/UPDATE/DELETE 전체를 부여한다. 경로를 주지 않으면 아무 권한도 없다. */
    public static MenuPermissionGuard guardGrantingAll(String... paths) throws Exception {
        return guard(true, true, true, true, paths);
    }

    /** 경로마다 전체 권한을 부여하되 deniedRoleCode 역할 사용자에게는 아무 권한도 주지 않는다. */
    public static MenuPermissionGuard guardGrantingAllExceptRole(String deniedRoleCode, String... paths)
            throws Exception {
        SystemMenuService menus = mock(SystemMenuService.class, org.mockito.Mockito.withSettings().lenient());
        MyMenuResponseVO empty = new MyMenuResponseVO();
        empty.setMenus(Collections.<MenuTreeNodeVO>emptyList());
        final SystemMenuService allMenus = grantingMenus(paths);
        when(menus.getMyMenuTree(any(), any(), any(), any())).thenAnswer(inv ->
                deniedRoleCode.equals(inv.getArgument(3)) ? empty : allMenus.getMyMenuTree(null, null, null, null));
        return new MenuPermissionGuard(menus);
    }

    private static SystemMenuService grantingMenus(String... paths) throws Exception {
        SystemMenuService menus = mock(SystemMenuService.class, org.mockito.Mockito.withSettings().lenient());
        MyMenuResponseVO response = new MyMenuResponseVO();
        List<MenuTreeNodeVO> nodes = new ArrayList<MenuTreeNodeVO>();
        for (String path : paths) {
            MenuPermissionVO permission = new MenuPermissionVO();
            permission.setRead(true);
            permission.setCreate(true);
            permission.setUpdate(true);
            permission.setDelete(true);
            MenuTreeNodeVO node = new MenuTreeNodeVO();
            node.setPath(path);
            node.setPermissions(permission);
            node.setChildren(Collections.<MenuTreeNodeVO>emptyList());
            nodes.add(node);
        }
        response.setMenus(nodes);
        when(menus.getMyMenuTree(any(), any(), any(), any())).thenReturn(response);
        return menus;
    }

    public static MenuPermissionGuard guard(boolean read, boolean create, boolean update, boolean delete,
            String... paths) throws Exception {
        SystemMenuService menus = mock(SystemMenuService.class, org.mockito.Mockito.withSettings().lenient());
        MyMenuResponseVO response = new MyMenuResponseVO();
        List<MenuTreeNodeVO> nodes = new ArrayList<MenuTreeNodeVO>();
        for (String path : paths) {
            MenuPermissionVO permission = new MenuPermissionVO();
            permission.setRead(read);
            permission.setCreate(create);
            permission.setUpdate(update);
            permission.setDelete(delete);
            MenuTreeNodeVO node = new MenuTreeNodeVO();
            node.setPath(path);
            node.setPermissions(permission);
            node.setChildren(Collections.<MenuTreeNodeVO>emptyList());
            nodes.add(node);
        }
        response.setMenus(nodes);
        when(menus.getMyMenuTree(any(), any(), any(), any())).thenReturn(response);
        return new MenuPermissionGuard(menus);
    }
}
