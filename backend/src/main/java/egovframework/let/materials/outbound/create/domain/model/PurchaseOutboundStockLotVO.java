package egovframework.let.materials.outbound.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 출고 LOT 도움창용 재고 LOT 행(품목·창고의 LOT·Location 단위 현재고) 응답 모델
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "출고 LOT 도움창용 재고 LOT 행 응답 모델")
@Getter
@Setter
public class PurchaseOutboundStockLotVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "LOT ID", example = "900")
    private Long lotId;

    @Schema(description = "LOT 번호")
    private String lotNo;

    @Schema(description = "품목 ID", example = "101")
    private Long materialId;

    @Schema(description = "창고 ID", example = "5")
    private Long warehouseId;

    @Schema(description = "Location 코드(미지정은 빈 문자열)")
    private String locationCode;

    @Schema(description = "현재고(excludeOutboundId가 있으면 그 출고의 기존 수량을 되돌린 값)", example = "12")
    private BigDecimal stockQty;

    @Schema(description = "제조일")
    private LocalDate manufactureDt;

    @Schema(description = "소비기한")
    private LocalDate expireDt;

    @Schema(description = "입고일")
    private LocalDate receiptDt;
}
