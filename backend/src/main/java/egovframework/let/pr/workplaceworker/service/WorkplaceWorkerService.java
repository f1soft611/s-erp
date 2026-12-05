package egovframework.let.pr.workplaceworker.service;

import java.util.List;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceRowVO;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceWorkerChangesVO;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceWorkerRowVO;

public interface WorkplaceWorkerService {
    List<WorkplaceRowVO> listWorkplaces(Long tenantId);
    List<WorkplaceWorkerRowVO> listWorkers(Long tenantId, Long groupId);
    List<WorkplaceWorkerRowVO> saveWorkers(Long tenantId, Long groupId, Long operatorUserId, WorkplaceWorkerChangesVO changes);
}
