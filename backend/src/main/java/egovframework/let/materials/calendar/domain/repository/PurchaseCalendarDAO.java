package egovframework.let.materials.calendar.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.materials.calendar.domain.model.PurchaseCalendarAuthorVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarEventVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarIncomingOrderVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarLinkedArrivalVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarLinkedInspectionVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarLinkedReceiptVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSearchVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarStockMovementVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarStockWarehouseVO;

@Repository
public class PurchaseCalendarDAO extends EgovAbstractMapper {

    public List<PurchaseCalendarEventVO> selectEvents(PurchaseCalendarSearchVO search) throws Exception {
        return selectList("PurchaseCalendarDAO.selectEvents", search);
    }

    public PurchaseCalendarEventVO selectEvent(Map<String, Object> params) throws Exception {
        return (PurchaseCalendarEventVO) selectOne("PurchaseCalendarDAO.selectEvent", params);
    }

    public PurchaseCalendarAuthorVO selectOrderAuthor(Map<String, Object> params) throws Exception {
        return (PurchaseCalendarAuthorVO) selectOne("PurchaseCalendarDAO.selectOrderAuthor", params);
    }

    public List<PurchaseCalendarLinkedArrivalVO> selectLinkedArrivals(Map<String, Object> params) throws Exception {
        return selectList("PurchaseCalendarDAO.selectLinkedArrivals", params);
    }

    public List<PurchaseCalendarLinkedInspectionVO> selectLinkedInspections(Map<String, Object> params) throws Exception {
        return selectList("PurchaseCalendarDAO.selectLinkedInspections", params);
    }

    public List<PurchaseCalendarLinkedReceiptVO> selectLinkedReceipts(Map<String, Object> params) throws Exception {
        return selectList("PurchaseCalendarDAO.selectLinkedReceipts", params);
    }

    public List<PurchaseCalendarStockWarehouseVO> selectOnhandByWarehouse(Map<String, Object> params) throws Exception {
        return selectList("PurchaseCalendarDAO.selectOnhandByWarehouse", params);
    }

    public List<PurchaseCalendarStockMovementVO> selectRecentMovements(Map<String, Object> params) throws Exception {
        return selectList("PurchaseCalendarDAO.selectRecentMovements", params);
    }

    public List<PurchaseCalendarIncomingOrderVO> selectIncomingOrders(Map<String, Object> params) throws Exception {
        return selectList("PurchaseCalendarDAO.selectIncomingOrders", params);
    }
}
