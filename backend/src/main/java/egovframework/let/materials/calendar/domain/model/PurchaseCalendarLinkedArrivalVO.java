package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarLinkedArrivalVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long purchaseArrivalId;
    private Long purchaseArrivalDetailId;
    private String arrivalNo;
    private String arrivalDt;
    private BigDecimal arrivalQty;
    private String inspectAt;
}
