package egovframework.let.sales.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

/** 수불원장 입고·출고 1건(되돌림 제외). */
@Getter
@Setter
public class SalesCalendarStockMovementVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private String postingDt;
    private BigDecimal qty;
    private String sourceNo;
}
