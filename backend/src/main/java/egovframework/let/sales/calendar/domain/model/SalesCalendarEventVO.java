package egovframework.let.sales.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

/**
 * 일정 1건. kind=PLAN은 출하계획 상세 1행, kind=ORDER_DUE는 수주 품목 라인 1행이다.
 * SQL은 원값과 건수를 채우고, 상태 문자열·late·remainingQty는 서비스가 SalesCalendarStatusRules로 채운다.
 */
@Getter
@Setter
public class SalesCalendarEventVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private String kind;
    private Long eventId;
    /** 출하계획 헤더 ID(PLAN 일정만 값이 있고 수주 일정은 null). 상세 패널의 댓글·변경이력 대상이다. */
    private Long salesDeliveryPlanId;
    private String eventDate;
    private String planNo;
    private String orderNo;
    private Long salesOrderId;
    private Long salesOrderDetailId;
    private Long customerId;
    private String customerName;
    private Long materialId;
    private BigDecimal onhandQty;
    private String materialCode;
    private String materialName;
    private String unit;
    private BigDecimal qty;
    private BigDecimal shippedQty;
    private BigDecimal remainingQty;
    private String shipmentStatus;
    private boolean late;
    private boolean orderLate;
    /** 출하계획 칩이 속한 수주 라인의 납기·수량·종결 여부. 납기 지연(orderLate) 판정용이며 조회 기간과 무관하게 읽는다. */
    private String orderDueDt;
    private BigDecimal orderQty;
    private BigDecimal orderShippedQty;
    private boolean orderClosed;
    private String statementStatus;
    private String closingStatus;
    private boolean hasPlan;
    private int deliveryCount;
    private int statementedCount;
    private int closedCount;
    private boolean closedOrCancelled;
    private String remark;
}
