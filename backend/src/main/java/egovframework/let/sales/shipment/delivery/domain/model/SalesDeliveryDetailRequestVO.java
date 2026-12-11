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
    /** 수정 시 저장된 상세와 맞출 ID(선택). 등록에서는 무시하고, 화면에서 새로 만든 행은 보내지 않는다. */
    private Long salesDeliveryDetailId;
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
