package egovframework.let.stock.lot.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * FEFO 분할 제안 응답 모델
 *
 * @author S-ERP
 * @since 2026.12.09
 * @version 1.0
 */
@Schema(description = "재고 LOT FEFO 분할 제안 응답 모델")
@Getter
@Setter
public class StockLotSuggestionVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "FEFO 순 배정 행")
    private List<StockAllocationVO> allocations;

    @Schema(description = "부족 수량(모두 채우면 0)", example = "0")
    private BigDecimal shortageQty;
}
