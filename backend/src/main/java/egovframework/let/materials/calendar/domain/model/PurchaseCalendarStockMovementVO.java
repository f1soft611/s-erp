package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "재고 이동 내역 모델")
@Getter
@Setter
public class PurchaseCalendarStockMovementVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "전기 일자(YYYY-MM-DD)")
    private String postingDt;

    @Schema(description = "이동 수량")
    private BigDecimal qty;

    @Schema(description = "원본 문서 번호(입고번호·출고번호 등)")
    private String sourceNo;
}
