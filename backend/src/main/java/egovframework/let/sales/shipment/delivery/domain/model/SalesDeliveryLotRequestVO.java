package egovframework.let.sales.shipment.delivery.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SalesDeliveryLotRequestVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private String locationCode;
    private Long lotId;
    private BigDecimal qty;
}
