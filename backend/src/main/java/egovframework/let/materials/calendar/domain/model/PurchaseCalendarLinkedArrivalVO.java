package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "발주상세에 연계된 입고 정보 모델")
@Getter
@Setter
public class PurchaseCalendarLinkedArrivalVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "입고 ID")
    private Long purchaseArrivalId;

    @Schema(description = "입고상세 ID")
    private Long purchaseArrivalDetailId;

    @Schema(description = "입고번호")
    private String arrivalNo;

    @Schema(description = "입고일자(YYYY-MM-DD)")
    private String arrivalDt;

    @Schema(description = "입고 수량")
    private BigDecimal arrivalQty;

    @Schema(description = "검사 필요 여부(Y/N)")
    private String inspectAt;
}
