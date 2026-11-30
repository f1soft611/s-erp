package egovframework.let.groupware.community.workspace.service.impl;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

@Service("workspaceAccessService")
public class WorkspaceAccessServiceImpl implements WorkspaceAccessService {

    static final String MENU_PATH = "/groupware/community/workspace";

    private final WorkspaceDAO workspaceDAO;
    private final SystemMenuService menuService;

    public WorkspaceAccessServiceImpl(WorkspaceDAO workspaceDAO, SystemMenuService menuService) {
        this.workspaceDAO = workspaceDAO;
        this.menuService = menuService;
    }

    @Override
    public MenuPermissionVO requireMenuPermission(LoginVO user) throws Exception {
        requireAuthenticated(user);
        MyMenuResponseVO tree = menuService.getMyMenuTree(user.getTenantId(), user.getId(), user.getRoleId(), user.getRoleCode());
        MenuPermissionVO permission = tree == null ? null : find(tree.getMenus());
        if (permission == null || !permission.isRead()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, ResponseCode.AUTH_ERROR.getMessage());
        }
        return permission;
    }

    @Override
    public WorkspaceUserVO requireUser(LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("loginCode", user.getId());
        WorkspaceUserVO found = workspaceDAO.selectUserContext(params);
        if (found == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, ResponseCode.AUTH_ERROR.getMessage());
        }
        return found;
    }

    @Override
    public int requireRoomLevel(LoginVO user, WorkspaceUserVO workspaceUser, Long roomId, int minLevel,
            String forbiddenMessage) throws Exception {
        if (roomId == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "방을 찾을 수 없습니다.");
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("roomId", roomId);
        params.put("userId", workspaceUser.getUserId());
        params.put("departmentId", workspaceUser.getDepartmentId());
        Integer rank = workspaceDAO.selectRoomLevelRank(params);
        if (rank == null || rank.intValue() <= 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "방을 찾을 수 없습니다.");
        }
        if (rank.intValue() < minLevel) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, forbiddenMessage);
        }
        return rank.intValue();
    }

    @Override
    public String levelName(int rank) {
        if (rank >= LEVEL_ADMIN) {
            return "admin";
        }
        return rank >= LEVEL_WRITE ? "write" : "read";
    }

    @Override
    public int levelRank(String level) {
        if ("admin".equals(level)) {
            return LEVEL_ADMIN;
        }
        return "write".equals(level) ? LEVEL_WRITE : LEVEL_READ;
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null || user.getTenantId() <= 0 || user.getId() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 테넌트를 확인해 주세요.");
        }
    }

    private MenuPermissionVO find(List<MenuTreeNodeVO> nodes) {
        if (nodes == null) {
            return null;
        }
        for (MenuTreeNodeVO node : nodes) {
            if (MENU_PATH.equals(node.getPath())) {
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
