package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarStockMovementVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private String postingDt;
    private BigDecimal qty;
    private String sourceNo;
}
