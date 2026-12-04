package egovframework.let.sales.order.status.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.sales.order.status.domain.model.SalesLineStatusFactVO;

/**
 * 수주 라인 상태 재계산용 MyBatis 데이터 접근 클래스.
 */
@Repository("salesLineStatusDAO")
public class SalesLineStatusDAO extends EgovAbstractMapper {

    /** 대상 수주 헤더를 id 오름차순으로 잠근다(동시 재계산 직렬화). */
    public List<Long> lockOrders(Map<String, Object> params) throws Exception {
        return selectList("SalesLineStatusDAO.lockOrders", params);
    }

    public List<SalesLineStatusFactVO> selectLineFacts(Map<String, Object> params) throws Exception {
        return selectList("SalesLineStatusDAO.selectLineFacts", params);
    }

    public int updateLineStatus(Map<String, Object> params) throws Exception {
        return update("SalesLineStatusDAO.updateLineStatus", params);
    }

    public int updateHeaderStatus(Map<String, Object> params) throws Exception {
        return update("SalesLineStatusDAO.updateHeaderStatus", params);
    }
}
