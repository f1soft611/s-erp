package egovframework.let.sales.shipment.delivery.domain.model;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SalesDeliveryRequestVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private LocalDate deliveryDt;
    private String deliveryType;
    private Long customerId;
    private Long salesOrderId;
    private String deliveryPlace;
    private String deliveryMethod;
    private String remark;
    private boolean overDeliveryConfirmed;
    /** true면 재고 부족·미선택이어도 재고 미처리(PENDING)로 저장한다. */
    private Boolean allowStockPending;
    private List<SalesDeliveryDetailRequestVO> details;
    private Map<String, Object> decimalPolicy;
    private Map<String, Object> decimalColumns;
}
