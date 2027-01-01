package egovframework.let.groupware.community.workspace.service.impl;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUnreadVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.groupware.community.workspace.service.WorkspaceUnreadService;

@Service("workspaceUnreadService")
public class WorkspaceUnreadServiceImpl implements WorkspaceUnreadService {

    private static final String DENIED = "조회 권한이 없습니다.";

    private final WorkspaceDAO workspaceDAO;
    private final WorkspaceAccessService accessService;

    public WorkspaceUnreadServiceImpl(WorkspaceDAO workspaceDAO, WorkspaceAccessService accessService) {
        this.workspaceDAO = workspaceDAO;
        this.accessService = accessService;
    }

    /** 처음 보는 방은 지금을 기준으로 삼아, 예전 글이 한꺼번에 '안 읽음'이 되지 않게 한다. */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public List<WorkspaceUnreadVO> list(LoginVO user) throws Exception {
        accessService.requireMenuPermission(user);
        Map<String, Object> params = params(user, accessService.requireUser(user));
        workspaceDAO.insertReadBaselines(params);
        return workspaceDAO.selectUnreadCounts(params);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void markRead(LoginVO user, Long roomId) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_READ, DENIED);
        Map<String, Object> params = params(user, me);
        params.put("roomId", roomId);
        workspaceDAO.upsertRead(params);
    }

    private Map<String, Object> params(LoginVO user, WorkspaceUserVO me) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("userId", me.getUserId());
        params.put("departmentId", me.getDepartmentId());
        params.put("loginCode", user.getId());
        return params;
    }
}
