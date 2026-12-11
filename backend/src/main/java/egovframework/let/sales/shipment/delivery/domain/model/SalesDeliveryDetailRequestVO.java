package egovframework.let.sales.shipment.delivery.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SalesDeliveryDetailRequestVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long materialId;
    private Long salesOrderId;
    private Long salesOrderDetailId;
    private Long salesDeliveryPlanDetailId;
    private Integer displayRowNumber;
    private BigDecimal deliveryQty;
    private BigDecimal unitPrice;
    private BigDecimal vatAmt;
    private Long warehouseId;
    private List<SalesDeliveryLotRequestVO> lots;
}
