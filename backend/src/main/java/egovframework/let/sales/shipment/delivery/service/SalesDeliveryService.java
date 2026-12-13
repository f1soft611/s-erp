package egovframework.let.sales.shipment.delivery.service;

import java.util.List;

import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliverySourceOrderSearchVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliverySourceOrderVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStatusSearchVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStatusVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStockProcessRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryVO;

public interface SalesDeliveryService {
    SalesDeliveryVO createDelivery(Long tenantId, String userId, SalesDeliveryRequestVO payload)
            throws Exception;

    SalesDeliveryVO getDelivery(Long tenantId, String userId, Long salesDeliveryId) throws Exception;

    SalesDeliveryVO updateDelivery(Long tenantId, String userId, Long salesDeliveryId,
            SalesDeliveryRequestVO payload) throws Exception;

    void deleteDelivery(Long tenantId, String userId, Long salesDeliveryId) throws Exception;

    List<SalesDeliverySourceOrderVO> listSourceOrders(Long tenantId, SalesDeliverySourceOrderSearchVO search)
            throws Exception;

    List<SalesDeliveryStatusVO> listStatus(Long tenantId, String userId, SalesDeliveryStatusSearchVO search)
            throws Exception;

    /**
     * 재고 미처리(PENDING) 상세에 창고·LOT를 배정해 출고를 반영한다(수불 일자 = 처리일).
     * 거래명세서·매출마감이 있어도 허용하며 수량·단가·금액과 수주·계획 수량은 바꾸지 않는다.
     */
    SalesDeliveryVO processStock(Long tenantId, String userId, Long salesDeliveryId,
            SalesDeliveryStockProcessRequestVO payload) throws Exception;
}
