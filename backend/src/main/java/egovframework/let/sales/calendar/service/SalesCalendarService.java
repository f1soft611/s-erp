package egovframework.let.sales.calendar.service;

import egovframework.let.sales.calendar.domain.model.SalesCalendarItemStockVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarOrderLineDetailVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarPlanDetailVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarResultVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarSearchVO;

/** 영업 종합캘린더 조회 서비스(읽기 전용). */
public interface SalesCalendarService {
    SalesCalendarResultVO listEvents(Long tenantId, String userId, SalesCalendarSearchVO search) throws Exception;

    SalesCalendarPlanDetailVO getPlanDetail(Long tenantId, String userId, Long planDetailId) throws Exception;

    SalesCalendarOrderLineDetailVO getOrderLineDetail(Long tenantId, String userId, Long orderDetailId)
            throws Exception;

    SalesCalendarItemStockVO getItemStock(Long tenantId, String userId, Long materialId) throws Exception;
}
