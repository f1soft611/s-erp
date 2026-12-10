package egovframework.let.sales.shipment.delivery.domain.model;

import java.io.Serializable;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SalesDeliveryStockProcessRequestVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private List<Detail> details;

    @Getter
    @Setter
    public static class Detail implements Serializable {
        private static final long serialVersionUID = 1L;
        private Long salesDeliveryDetailId;
        private Long warehouseId;
        private List<SalesDeliveryLotRequestVO> lots;
    }
}
