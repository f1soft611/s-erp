package egovframework.let.system.protection;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

/**
 * 메뉴 경로(URL) 기준 메뉴 권한(READ/CREATE/UPDATE/DELETE) 확인 공통 헬퍼. {@link #require} 는 플랫폼 관리자 판정을 하지 않고,
 * {@link #authorize} 는 플랫폼 관리자를 먼저 통과시킨 뒤 그 외 사용자에게 {@link #require} 를 적용한다.
 * @author S-ERP
 * @since 2026.12.01
 * @version 1.0
 */
@Component
public class MenuPermissionGuard {

    public enum Action { READ, CREATE, UPDATE, DELETE }

    private final SystemMenuService menus;

    public MenuPermissionGuard(SystemMenuService menus) {
        this.menus = menus;
    }

    /** 인증 정보가 없으면 401, 지정한 메뉴 경로의 권한이 없으면 403. 메뉴 조회 실패는 그대로 전파한다. */
    public void require(LoginVO user, String menuPath, Action action) throws Exception {
        if (user == null || user.getTenantId() == null || user.getTenantId() < 1 || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
        MyMenuResponseVO tree = menus.getMyMenuTree(user.getTenantId(), user.getId(), user.getRoleId(), user.getRoleCode());
        if (tree == null || !permitted(tree.getMenus(), trimTrailingSlash(menuPath), action)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, ResponseCode.AUTH_ERROR.getMessage());
        }
    }

    /**
     * 플랫폼 관리자는 메뉴 권한 확인 없이 통과(true), 그 외 사용자는 {@link #require} 로 확인하고 통과하면 false 를 반환한다.
     * 반환값은 서비스가 플랫폼 전용 노출 제한에 쓰며 요청 파라미터로는 정할 수 없다.
     */
    public boolean authorize(LoginVO user, String menuPath, Action action) throws Exception {
        if (PlatformAdminGuard.isPlatformAdmin(user)) {
            PlatformAdminGuard.requirePlatformAdmin(user);
            return true;
        }
        require(user, menuPath, action);
        return false;
    }

    private boolean permitted(List<MenuTreeNodeVO> nodes, String menuPath, Action action) {
        if (nodes == null) {
            return false;
        }
        for (MenuTreeNodeVO node : nodes) {
            if (menuPath.equals(trimTrailingSlash(node.getPath())) && allows(node.getPermissions(), action)) {
                return true;
            }
            if (permitted(node.getChildren(), menuPath, action)) {
                return true;
            }
        }
        return false;
    }

    private static boolean allows(MenuPermissionVO permission, Action action) {
        if (permission == null) {
            return false;
        }
        switch (action) {
            case READ:
                return permission.isRead();
            case CREATE:
                return permission.isCreate();
            case UPDATE:
                return permission.isUpdate();
            case DELETE:
                return permission.isDelete();
            default:
                return false;
        }
    }

    private static String trimTrailingSlash(String path) {
        if (path == null) {
            return "";
        }
        return path.endsWith("/") ? path.substring(0, path.length() - 1) : path;
    }
}
