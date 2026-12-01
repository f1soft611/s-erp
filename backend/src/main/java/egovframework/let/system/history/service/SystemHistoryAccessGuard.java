package egovframework.let.system.history.service;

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
 * 이력관리 메뉴(/settings/system/history) 읽기 권한 확인. 모든 이력 탭이 공유한다.
 * @author S-ERP
 * @since 2026.11.30
 * @version 1.0
 */
@Component
public class SystemHistoryAccessGuard {

    public static final String HISTORY_MENU_PATH = "/settings/system/history";

    private final SystemMenuService menus;

    public SystemHistoryAccessGuard(SystemMenuService menus) {
        this.menus = menus;
    }

    /** 인증 정보가 없으면 401, 이력관리 메뉴 READ 권한이 없으면 403. 메뉴 조회 실패는 그대로 전파한다. */
    public void requireRead(LoginVO user) throws Exception {
        requireRead(user, HISTORY_MENU_PATH);
    }

    /**
     * 인증 정보가 없으면 401, 지정한 메뉴 경로의 READ 권한이 없으면 403. 업무 화면 안에서 보는 문서별 이력처럼
     * 이력관리 메뉴가 아니라 해당 업무 메뉴 권한을 따르는 조회에 쓴다. 메뉴 조회 실패는 그대로 전파한다.
     */
    public void requireRead(LoginVO user, String menuPath) throws Exception {
        if (user == null || user.getTenantId() == null || user.getTenantId() < 1 || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
        MyMenuResponseVO tree = menus.getMyMenuTree(user.getTenantId(), user.getId(), user.getRoleId(), user.getRoleCode());
        if (tree == null || !canRead(tree.getMenus(), trimTrailingSlash(menuPath))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, ResponseCode.AUTH_ERROR.getMessage());
        }
    }

    private boolean canRead(List<MenuTreeNodeVO> nodes, String menuPath) {
        if (nodes == null) {
            return false;
        }
        for (MenuTreeNodeVO node : nodes) {
            MenuPermissionVO permission = node.getPermissions();
            if (menuPath.equals(trimTrailingSlash(node.getPath())) && permission != null && permission.isRead()) {
                return true;
            }
            if (canRead(node.getChildren(), menuPath)) {
                return true;
            }
        }
        return false;
    }

    private static String trimTrailingSlash(String path) {
        if (path == null) {
            return "";
        }
        return path.endsWith("/") ? path.substring(0, path.length() - 1) : path;
    }
}
