package egovframework.let.materials.outbound.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * FEFO 분할 제안 응답 모델. 재고가 모자라면 가능한 만큼만 채우고 부족 수량을 돌려준다.
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "FEFO 분할 제안 응답 모델")
@Getter
@Setter
public class PurchaseOutboundLotSuggestionVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "자재출고의뢰 상세 ID", example = "400")
    private Long purchaseOutboundRequestDetailId;

    @Schema(description = "품목 ID", example = "101")
    private Long materialId;

    @Schema(description = "창고 ID", example = "5")
    private Long warehouseId;

    @Schema(description = "채우려는 수량(요청 qty, 없으면 의뢰 잔량)", example = "10")
    private BigDecimal requestedQty;

    @Schema(description = "제안으로 채운 수량 합계", example = "8")
    private BigDecimal suggestedQty;

    @Schema(description = "부족 수량(재고 부족분, 없으면 0)", example = "2")
    private BigDecimal shortageQty;

    @Schema(description = "FEFO 순 분할 제안 행")
    private List<PurchaseOutboundLotSuggestionRowVO> rows = new ArrayList<PurchaseOutboundLotSuggestionRowVO>();
}
