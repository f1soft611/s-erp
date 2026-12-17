package egovframework.let.sales.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

/** 상세 패널의 연결 납품 행(출하계획 상세에 연결된 납품 상세 1행). */
@Getter
@Setter
public class SalesCalendarLinkedDeliveryVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long salesDeliveryDetailId;
    private String deliveryNo;
    private String deliveryDt;
    private BigDecimal deliveryQty;
    private String statementNo;
    private boolean closed;
}
