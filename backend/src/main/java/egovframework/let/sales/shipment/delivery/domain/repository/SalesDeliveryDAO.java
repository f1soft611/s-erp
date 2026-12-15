package egovframework.let.sales.shipment.delivery.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliverySourceOrderHeaderVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliverySourceOrderVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStatusVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryVO;

@Repository("salesDeliveryDAO")
public class SalesDeliveryDAO extends EgovAbstractMapper {
    public boolean existsActiveCustomer(Map<String, Object> params) throws Exception {
        return Boolean.TRUE.equals(selectOne("SalesDeliveryDAO.existsActiveCustomer", params));
    }

    public boolean existsActiveMaterial(Map<String, Object> params) throws Exception {
        return Boolean.TRUE.equals(selectOne("SalesDeliveryDAO.existsActiveMaterial", params));
    }

    /** 같은 테넌트의 사용 중(미폐기) 창고인지 확인한다. */
    public boolean existsActiveWarehouse(Map<String, Object> params) throws Exception {
        return Boolean.TRUE.equals(selectOne("SalesDeliveryDAO.existsActiveWarehouse", params));
    }

    public SalesDeliverySourceOrderHeaderVO lockSourceOrder(Map<String, Object> params) throws Exception {
        return selectOne("SalesDeliveryDAO.lockSourceOrder", params);
    }

    public SalesDeliverySourceOrderVO selectSourceOrderDetail(Map<String, Object> params)
            throws Exception {
        return selectOne("SalesDeliveryDAO.selectSourceOrderDetail", params);
    }

    public SalesDeliverySourceOrderVO selectSourcePlanDetail(Map<String, Object> params) throws Exception {
        return selectOne("SalesDeliveryDAO.selectSourcePlanDetail", params);
    }

    public List<SalesDeliverySourceOrderVO> selectSourceOrders(Map<String, Object> params)
            throws Exception {
        return selectList("SalesDeliveryDAO.selectSourceOrders", params);
    }

    public Long insertDeliveryHeader(Map<String, Object> params) throws Exception {
        return selectOne("SalesDeliveryDAO.insertDeliveryHeader", params);
    }

    public Long insertDeliveryDetail(Map<String, Object> params) throws Exception {
        return selectOne("SalesDeliveryDAO.insertDeliveryDetail", params);
    }

    public SalesDeliveryVO selectDelivery(Map<String, Object> params) throws Exception {
        return selectOne("SalesDeliveryDAO.selectDelivery", params);
    }

    public SalesDeliveryVO lockDeliveryHeader(Map<String, Object> params) throws Exception {
        return selectOne("SalesDeliveryDAO.lockDeliveryHeader", params);
    }

    public int countClosedDetails(Map<String, Object> params) throws Exception {
        Integer count = selectOne("SalesDeliveryDAO.countClosedDetails", params);
        return count == null ? 0 : count;
    }

    public int countStatementedOrClosedDetails(Map<String, Object> params) throws Exception {
        Integer count = selectOne("SalesDeliveryDAO.countStatementedOrClosedDetails", params);
        return count == null ? 0 : count;
    }

    public List<SalesDeliveryDetailVO> selectDeliveryDetails(Map<String, Object> params)
            throws Exception {
        return selectList("SalesDeliveryDAO.selectDeliveryDetails", params);
    }

    public int updateDeliveryHeader(Map<String, Object> params) throws Exception {
        return update("SalesDeliveryDAO.updateDeliveryHeader", params);
    }

    public int deleteDeliveryDetails(Map<String, Object> params) throws Exception {
        return delete("SalesDeliveryDAO.deleteDeliveryDetails", params);
    }

    public int adjustShippedQty(Map<String, Object> params) throws Exception {
        return update("SalesDeliveryDAO.adjustShippedQty", params);
    }

    public int adjustPlanDeliveredQty(Map<String, Object> params) throws Exception {
        return update("SalesDeliveryDAO.adjustPlanDeliveredQty", params);
    }

    public int softDeleteDeliveryHeader(Map<String, Object> params) throws Exception {
        return update("SalesDeliveryDAO.softDeleteDeliveryHeader", params);
    }

    public List<SalesDeliveryStatusVO> selectDeliveryStatus(Map<String, Object> params)
            throws Exception {
        return selectList("SalesDeliveryDAO.selectDeliveryStatus", params);
    }

    public Long insertDeliveryLot(Map<String, Object> params) throws Exception {
        return selectOne("SalesDeliveryDAO.insertDeliveryLot", params);
    }

    /** 납품 ID 기준 전체 상세의 LOT 배분(상세 ID, lot_seq 순). */
    public List<SalesDeliveryLotVO> selectDeliveryLots(Map<String, Object> params) throws Exception {
        return selectList("SalesDeliveryDAO.selectDeliveryLots", params);
    }

    public int deleteDeliveryLots(Map<String, Object> params) throws Exception {
        return delete("SalesDeliveryDAO.deleteDeliveryLots", params);
    }

    public int updateDetailStock(Map<String, Object> params) throws Exception {
        return update("SalesDeliveryDAO.updateDetailStock", params);
    }

    /** 맞춘 상세의 행번호·품목·수량·단가·금액만 제자리 갱신한다(재고 컬럼은 건드리지 않음). */
    public int updateDeliveryDetail(Map<String, Object> params) throws Exception {
        return update("SalesDeliveryDAO.updateDeliveryDetail", params);
    }

    /** 지정한 상세들의 LOT 배정 행을 지운다. 키 detailIds(List&lt;Long&gt;)는 비어 있으면 안 된다. */
    public int deleteDeliveryLotsByDetailIds(Map<String, Object> params) throws Exception {
        return delete("SalesDeliveryDAO.deleteDeliveryLotsByDetailIds", params);
    }

    /** 지정한 상세들을 지운다. 키 detailIds(List&lt;Long&gt;)는 비어 있으면 안 된다. */
    public int deleteDeliveryDetailsByIds(Map<String, Object> params) throws Exception {
        return delete("SalesDeliveryDAO.deleteDeliveryDetailsByIds", params);
    }

    /** 납품의 남은 상세 line_no를 한 번에 +100000 해 재배치 중 UNIQUE 충돌을 피한다. */
    public int shiftDetailLineNos(Map<String, Object> params) throws Exception {
        return update("SalesDeliveryDAO.shiftDetailLineNos", params);
    }
}
