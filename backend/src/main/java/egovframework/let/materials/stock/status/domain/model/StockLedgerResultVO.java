package egovframework.let.materials.stock.status.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 재고 수불 이력 조회 결과
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "재고 수불 이력 조회 결과")
@Getter
@Setter
public class StockLedgerResultVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "이력 행 목록(과거 → 최신)")
    private List<StockLedgerRowVO> rows;

    @Schema(description = "이력 합계(부호 적용)", example = "10")
    private BigDecimal balanceQty;

    @Schema(description = "1000행을 넘어 최신 1000행만 돌려준 경우 true", example = "false")
    private boolean truncated;
}
