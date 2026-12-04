package egovframework.let.pr.workplaceworker.service.impl;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceRowVO;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceWorkerAddVO;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceWorkerChangesVO;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceWorkerRowVO;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceWorkerUpdateVO;
import egovframework.let.pr.workplaceworker.domain.repository.WorkplaceWorkerDAO;
import egovframework.let.pr.workplaceworker.service.WorkplaceWorkerService;

@Service("workplaceWorkerService")
public class WorkplaceWorkerServiceImpl extends EgovAbstractServiceImpl implements WorkplaceWorkerService {
    private final WorkplaceWorkerDAO dao;

    public WorkplaceWorkerServiceImpl(WorkplaceWorkerDAO dao) {
        this.dao = dao;
    }

    @Override
    public List<WorkplaceRowVO> listWorkplaces(Long tenantId) {
        requireTenant(tenantId);
        return dao.listWorkplaces(tenantId);
    }

    @Override
    public List<WorkplaceWorkerRowVO> listWorkers(Long tenantId, Long groupId) {
        requireTenant(tenantId);
        requireGroup(groupId);
        return dao.listWorkers(workerParams(tenantId, groupId));
    }

    /** 작업장 하나의 작업자 매핑을 추가/조장 토글/삭제한다. 조장은 제한 없이 여러 명 가능하다. */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public List<WorkplaceWorkerRowVO> saveWorkers(Long tenantId, Long groupId, Long operatorUserId, WorkplaceWorkerChangesVO changes) {
        requireTenant(tenantId);
        requireGroup(groupId);
        if (changes == null || changes.getAdded() == null || changes.getUpdated() == null || changes.getDeletedMapIds() == null) {
            throw new IllegalArgumentException("변경 내용을 확인해 주세요.");
        }

        for (Long mapId : changes.getDeletedMapIds()) {
            if (mapId == null || mapId <= 0) throw new IllegalArgumentException("삭제할 작업자 정보를 확인해 주세요.");
            Map<String, Object> params = workerParams(tenantId, groupId);
            params.put("mapId", mapId);
            if (dao.deleteWorker(params) != 1) throw new IllegalArgumentException("대상 작업자가 없거나 이미 삭제되었습니다.");
        }

        for (WorkplaceWorkerUpdateVO row : changes.getUpdated()) {
            if (row == null || row.getMapId() == null || row.getMapId() <= 0) {
                throw new IllegalArgumentException("수정할 작업자 정보를 확인해 주세요.");
            }
            Map<String, Object> params = workerParams(tenantId, groupId);
            params.put("mapId", row.getMapId());
            params.put("teamLeader", row.isTeamLeader());
            params.put("updatedBy", operatorUserId);
            if (dao.updateWorker(params) != 1) throw new IllegalArgumentException("대상 작업자가 없습니다.");
        }

        Set<Long> addedUserIds = new HashSet<>();
        for (WorkplaceWorkerAddVO row : changes.getAdded()) {
            if (row == null || row.getUserId() == null || row.getUserId() <= 0) {
                throw new IllegalArgumentException("추가할 작업자를 선택해 주세요.");
            }
            if (!addedUserIds.add(row.getUserId())) {
                throw new IllegalArgumentException("이미 추가 목록에 있는 작업자입니다.");
            }
            Map<String, Object> params = workerParams(tenantId, groupId);
            params.put("userId", row.getUserId());
            params.put("teamLeader", row.isTeamLeader());
            params.put("createdBy", operatorUserId);
            if (dao.insertWorker(params) == null) {
                throw new IllegalArgumentException("이미 등록된 작업자입니다.");
            }
        }

        return dao.listWorkers(workerParams(tenantId, groupId));
    }

    private Map<String, Object> workerParams(Long tenantId, Long groupId) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("groupId", groupId);
        return params;
    }

    private void requireTenant(Long tenantId) {
        if (tenantId == null || tenantId <= 0) throw new IllegalArgumentException("테넌트를 확인해 주세요.");
    }

    private void requireGroup(Long groupId) {
        if (groupId == null || groupId <= 0) throw new IllegalArgumentException("작업장을 선택해 주세요.");
    }
}
