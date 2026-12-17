package egovframework.let.sales.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

/** 입고예정(발주 잔량이 남은 발주 품목 행). */
@Getter
@Setter
public class SalesCalendarIncomingOrderVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private String orderNo;
    private String deliveryDt;
    private BigDecimal orderQty;
    private BigDecimal receivedQty;
    private BigDecimal remainingQty;
}
