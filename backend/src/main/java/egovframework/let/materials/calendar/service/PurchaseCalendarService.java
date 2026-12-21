package egovframework.let.materials.calendar.service;

import egovframework.let.materials.calendar.domain.model.PurchaseCalendarItemStockVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarOrderLineDetailVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarResultVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSearchVO;

public interface PurchaseCalendarService {
    PurchaseCalendarResultVO listEvents(Long tenantId, PurchaseCalendarSearchVO search) throws Exception;

    PurchaseCalendarOrderLineDetailVO getOrderLineDetail(Long tenantId, Long purchaseOrderDetailId) throws Exception;

    PurchaseCalendarItemStockVO getItemStock(Long tenantId, Long materialId) throws Exception;
}
