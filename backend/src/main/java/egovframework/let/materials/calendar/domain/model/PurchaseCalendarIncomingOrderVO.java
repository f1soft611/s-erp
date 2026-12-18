package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "예정 발주 정보 모델")
@Getter
@Setter
public class PurchaseCalendarIncomingOrderVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "발주번호")
    private String orderNo;

    @Schema(description = "납기일(YYYY-MM-DD)")
    private String deliveryDt;

    @Schema(description = "발주 수량")
    private BigDecimal orderQty;

    @Schema(description = "수입(입고)된 수량")
    private BigDecimal receivedQty;

    @Schema(description = "남은 수량(발주수량 - 수입수량)")
    private BigDecimal remainingQty;
}
