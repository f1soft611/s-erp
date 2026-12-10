package egovframework.let.stock.lot.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 범용 재고 LOT 행(품목·창고의 LOT·Location 단위 가용 재고) 응답 모델
 *
 * @author S-ERP
 * @since 2026.12.09
 * @version 1.0
 */
@Schema(description = "재고 LOT 행 응답 모델")
@Getter
@Setter
public class StockLotVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "LOT ID", example = "900")
    private Long lotId;

    @Schema(description = "LOT 번호")
    private String lotNo;

    @Schema(description = "Location 코드(미지정은 빈 문자열)")
    private String locationCode;

    @Schema(description = "가용 수량(excludeSource가 있으면 그 문서의 유효 출고 수량을 되돌린 값)", example = "12")
    private BigDecimal availableQty;

    @Schema(description = "소비기한")
    private LocalDate expireDt;

    @Schema(description = "제조일")
    private LocalDate manufactureDt;

    @Schema(description = "입고일")
    private LocalDate receiptDt;
}
