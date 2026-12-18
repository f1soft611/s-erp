package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarItemStockVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long materialId;
    private BigDecimal onhandQty;
    private List<PurchaseCalendarStockWarehouseVO> warehouses;
    private List<PurchaseCalendarStockMovementVO> recentReceipts;
    private List<PurchaseCalendarStockMovementVO> recentOutbound;
    private List<PurchaseCalendarIncomingOrderVO> incoming;
}
