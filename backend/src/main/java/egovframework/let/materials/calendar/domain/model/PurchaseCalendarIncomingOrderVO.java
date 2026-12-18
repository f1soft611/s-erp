package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarIncomingOrderVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private String orderNo;
    private String deliveryDt;
    private BigDecimal orderQty;
    private BigDecimal receivedQty;
    private BigDecimal remainingQty;
}
