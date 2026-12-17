package egovframework.let.sales.calendar.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.sales.calendar.domain.model.SalesCalendarAuthorVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarEventVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarIncomingOrderVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarLinkedDeliveryVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarSearchVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarStockMovementVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarStockWarehouseVO;

/** 영업 종합캘린더 조회 전용 DAO. 상세 조회의 Map 파라미터 키는 tenantId, eventId. */
@Repository("salesCalendarDAO")
public class SalesCalendarDAO extends EgovAbstractMapper {
    public List<SalesCalendarEventVO> selectPlanEvents(SalesCalendarSearchVO search) throws Exception {
        return selectList("SalesCalendarDAO.selectPlanEvents", search);
    }

    public List<SalesCalendarEventVO> selectOrderDueEvents(SalesCalendarSearchVO search) throws Exception {
        return selectList("SalesCalendarDAO.selectOrderDueEvents", search);
    }

    public SalesCalendarEventVO selectPlanEvent(Map<String, Object> params) throws Exception {
        return selectOne("SalesCalendarDAO.selectPlanEvent", params);
    }

    public SalesCalendarAuthorVO selectPlanAuthor(Map<String, Object> params) throws Exception {
        return selectOne("SalesCalendarDAO.selectPlanAuthor", params);
    }

    public SalesCalendarAuthorVO selectOrderAuthor(Map<String, Object> params) throws Exception {
        return selectOne("SalesCalendarDAO.selectOrderAuthor", params);
    }

    public SalesCalendarEventVO selectOrderDueEvent(Map<String, Object> params) throws Exception {
        return selectOne("SalesCalendarDAO.selectOrderDueEvent", params);
    }

    public List<SalesCalendarLinkedDeliveryVO> selectLinkedDeliveries(Map<String, Object> params) throws Exception {
        return selectList("SalesCalendarDAO.selectLinkedDeliveries", params);
    }

    public List<SalesCalendarEventVO> selectPlansOfOrderLine(Map<String, Object> params) throws Exception {
        return selectList("SalesCalendarDAO.selectPlansOfOrderLine", params);
    }

    /** Map 키: tenantId, materialId. */
    public List<SalesCalendarStockWarehouseVO> selectOnhandByWarehouse(Map<String, Object> params) throws Exception {
        return selectList("SalesCalendarDAO.selectOnhandByWarehouse", params);
    }

    /** Map 키: tenantId, materialId, ioType, ioSign, limit. 되돌림 행·되돌려진 원본은 제외한다. */
    public List<SalesCalendarStockMovementVO> selectRecentMovements(Map<String, Object> params) throws Exception {
        return selectList("SalesCalendarDAO.selectRecentMovements", params);
    }

    /** Map 키: tenantId, materialId. */
    public List<SalesCalendarIncomingOrderVO> selectIncomingOrders(Map<String, Object> params) throws Exception {
        return selectList("SalesCalendarDAO.selectIncomingOrders", params);
    }
}
