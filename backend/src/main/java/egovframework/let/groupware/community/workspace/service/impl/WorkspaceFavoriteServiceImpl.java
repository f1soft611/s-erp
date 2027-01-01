package egovframework.let.groupware.community.workspace.service.impl;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceFavoriteVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.groupware.community.workspace.service.WorkspaceFavoriteService;

@Service("workspaceFavoriteService")
public class WorkspaceFavoriteServiceImpl implements WorkspaceFavoriteService {

    private static final String ROOM = "ROOM";
    private static final String DENIED = "조회 권한이 없습니다.";

    private final WorkspaceDAO workspaceDAO;
    private final WorkspaceAccessService accessService;

    public WorkspaceFavoriteServiceImpl(WorkspaceDAO workspaceDAO, WorkspaceAccessService accessService) {
        this.workspaceDAO = workspaceDAO;
        this.accessService = accessService;
    }

    @Override
    public List<WorkspaceFavoriteVO> list(LoginVO user) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        return workspaceDAO.selectFavorites(params(user, me));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void add(LoginVO user, String type, Long targetId) throws Exception {
        requireType(type);
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        accessService.requireRoomLevel(user, me, targetId, WorkspaceAccessService.LEVEL_READ, DENIED);
        workspaceDAO.insertFavorite(params(user, me, type, targetId));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void remove(LoginVO user, String type, Long targetId) throws Exception {
        requireType(type);
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        workspaceDAO.deleteFavorite(params(user, me, type, targetId));
    }

    private void requireType(String type) {
        if (!ROOM.equals(type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "관심 대상 종류가 올바르지 않습니다.");
        }
    }

    private Map<String, Object> params(LoginVO user, WorkspaceUserVO me) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("userId", me.getUserId());
        return params;
    }

    private Map<String, Object> params(LoginVO user, WorkspaceUserVO me, String type, Long targetId) {
        Map<String, Object> params = params(user, me);
        params.put("targetType", type);
        params.put("targetId", targetId);
        return params;
    }
}
