package egovframework.let.groupware.community.works.service.impl;

import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.works.service.WorksAccessService;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;

@Service("worksAccessService")
public class WorksAccessServiceImpl implements WorksAccessService {

    private final WorksDAO worksDAO;

    public WorksAccessServiceImpl(WorksDAO worksDAO) {
        this.worksDAO = worksDAO;
    }

    @Override
    public int requireAppLevel(LoginVO user, WorkspaceUserVO me, Long appId, int minLevel, String forbiddenMessage)
            throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("appId", appId);
        params.put("userId", me.getUserId());
        params.put("departmentId", me.getDepartmentId());
        Integer rank = worksDAO.selectAppLevelRank(params);
        if (rank == null || rank.intValue() <= 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "업무 표를 찾을 수 없습니다.");
        }
        if (rank.intValue() < minLevel) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, forbiddenMessage);
        }
        return rank.intValue();
    }
}
