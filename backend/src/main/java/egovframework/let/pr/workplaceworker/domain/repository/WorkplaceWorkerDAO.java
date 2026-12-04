package egovframework.let.pr.workplaceworker.domain.repository;

import java.util.List;
import java.util.Map;
import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceRowVO;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceWorkerRowVO;

@Repository("workplaceWorkerDAO")
public class WorkplaceWorkerDAO extends EgovAbstractMapper {
    public List<WorkplaceRowVO> listWorkplaces(Long tenantId) {
        return selectList("WorkplaceWorkerDAO.listWorkplaces", tenantId);
    }

    public List<WorkplaceWorkerRowVO> listWorkers(Map<String, Object> params) {
        return selectList("WorkplaceWorkerDAO.listWorkers", params);
    }

    public Long insertWorker(Map<String, Object> params) {
        return selectOne("WorkplaceWorkerDAO.insertWorker", params);
    }

    public int updateWorker(Map<String, Object> params) {
        return update("WorkplaceWorkerDAO.updateWorker", params);
    }

    public int deleteWorker(Map<String, Object> params) {
        return delete("WorkplaceWorkerDAO.deleteWorker", params);
    }
}
