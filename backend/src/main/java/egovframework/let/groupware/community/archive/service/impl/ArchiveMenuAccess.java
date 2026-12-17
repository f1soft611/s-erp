package egovframework.let.groupware.community.archive.service.impl;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

/** 자료실 메뉴의 역할별 메뉴 권한(읽기/등록/수정/삭제)을 확인한다. 권한이 없으면 403. */
@Component
public class ArchiveMenuAccess {
    static final String MENU_PATH = "/groupware/community/archive";

    public enum Action { READ, CREATE, UPDATE, DELETE }

    private final SystemMenuService menuService;

    public ArchiveMenuAccess(SystemMenuService menuService) {
        this.menuService = menuService;
    }

    public void require(LoginVO user, Action action) throws Exception {
        MyMenuResponseVO tree = menuService.getMyMenuTree(user.getTenantId(), user.getId(), user.getRoleId(),
                user.getRoleCode());
        MenuPermissionVO permission = tree == null ? null : find(tree.getMenus());
        if (permission == null || !allowed(permission, action)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, ResponseCode.AUTH_ERROR.getMessage());
        }
    }

    private static boolean allowed(MenuPermissionVO permission, Action action) {
        switch (action) {
            case CREATE:
                return permission.isCreate();
            case UPDATE:
                return permission.isUpdate();
            case DELETE:
                return permission.isDelete();
            default:
                return permission.isRead();
        }
    }

    private MenuPermissionVO find(List<MenuTreeNodeVO> nodes) {
        if (nodes == null) {
            return null;
        }
        for (MenuTreeNodeVO node : nodes) {
            String path = node.getPath() != null && node.getPath().endsWith("/")
                    ? node.getPath().substring(0, node.getPath().length() - 1) : node.getPath();
            if (MENU_PATH.equals(path)) {
                return node.getPermissions();
            }
            MenuPermissionVO child = find(node.getChildren());
            if (child != null) {
                return child;
            }
        }
        return null;
    }
}
