package egovframework.let.sales.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

/** 상세 패널용 품목 재고 상태 요약. */
@Getter
@Setter
public class SalesCalendarItemStockVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long materialId;
    private BigDecimal onhandQty = BigDecimal.ZERO;
    private List<SalesCalendarStockWarehouseVO> warehouses = new ArrayList<SalesCalendarStockWarehouseVO>();
    private List<SalesCalendarStockMovementVO> recentReceipts = new ArrayList<SalesCalendarStockMovementVO>();
    private List<SalesCalendarStockMovementVO> recentDeliveries = new ArrayList<SalesCalendarStockMovementVO>();
    private List<SalesCalendarIncomingOrderVO> incoming = new ArrayList<SalesCalendarIncomingOrderVO>();
}
