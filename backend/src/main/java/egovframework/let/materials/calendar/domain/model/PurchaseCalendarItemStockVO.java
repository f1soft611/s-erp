package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "품목 재고 상세 정보 모델")
@Getter
@Setter
public class PurchaseCalendarItemStockVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "품목 ID")
    private Long materialId;

    @Schema(description = "현재 재고 수량")
    private BigDecimal onhandQty;

    @Schema(description = "창고별 재고 목록")
    private List<PurchaseCalendarStockWarehouseVO> warehouses;

    @Schema(description = "최근 입고 내역 목록")
    private List<PurchaseCalendarStockMovementVO> recentReceipts;

    @Schema(description = "최근 출고 내역 목록")
    private List<PurchaseCalendarStockMovementVO> recentOutbound;

    @Schema(description = "예정 발주 목록")
    private List<PurchaseCalendarIncomingOrderVO> incoming;
}
