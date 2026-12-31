package egovframework.let.search.service.impl;

import java.util.ArrayList;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.search.domain.model.SearchItemVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

/** 통합검색과 연관 문서가 함께 쓰는 로그인·메뉴 READ 확인. */
final class SearchAccess {
    private SearchAccess() {
    }

    static void requireLogin(LoginVO user) {
        if (user == null || user.getTenantId() == null || user.getTenantId() <= 0
                // 18자리 이하로 제한해 SQL 의 CAST(userId AS bigint) 가 넘치지 않게 한다.
                || user.getUniqId() == null || !user.getUniqId().matches("[1-9][0-9]{0,17}")
                || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
        }
    }

    /** 내가 읽을 수 있는 말단 메뉴. path 가 곧 읽기 권한 판정 키다. */
    static List<SearchItemVO> readableMenus(SystemMenuService menuService, LoginVO user) throws Exception {
        MyMenuResponseVO tree = menuService.getMyMenuTree(
                user.getTenantId(), user.getId(), user.getRoleId(), user.getRoleCode());
        if (tree == null || tree.getMenus() == null) {
            throw new IllegalStateException("검색 권한을 확인할 수 없습니다.");
        }
        List<SearchItemVO> menus = new ArrayList<>();
        // The root nodes are modules, not searchable menus.
        for (MenuTreeNodeVO module : tree.getMenus()) {
            collectMenus(module.getChildren(), module.getName(), menus);
        }
        return menus;
    }

    private static void collectMenus(List<MenuTreeNodeVO> nodes, String breadcrumb, List<SearchItemVO> result) {
        if (nodes == null) return;
        for (MenuTreeNodeVO node : nodes) {
            String label = node.getName() == null ? "" : node.getName();
            if (node.getChildren() != null && !node.getChildren().isEmpty()) {
                collectMenus(node.getChildren(), breadcrumb + " > " + label, result);
            } else if (node.getMenuId() != null && node.getPermissions() != null
                    && node.getPermissions().isRead() && internalPath(node.getPath())) {
                result.add(new SearchItemVO(node.getMenuId(), "MENU", label, breadcrumb, node.getPath()));
            }
        }
    }

    private static boolean internalPath(String path) {
        return path != null && path.startsWith("/") && !path.startsWith("//")
                && !path.contains("\\") && path.chars().noneMatch(Character::isISOControl);
    }
}
