package egovframework.let.sales.shipment.delivery.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SalesDeliverySourceOrderHeaderVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long salesOrderId;
    private Long customerId;
    private String status;
    private String deliveryPlace;
    private String deliveryMethod;
    /** 수주 부가세구분(TAXABLE, ZERO_RATED, EXEMPT). 값이 없으면 과세로 본다. */
    private String taxType;
    /** 수주 부가세 포함 여부(Y, N). 값이 없으면 N으로 본다. */
    private String vatIncludedAt;
}
