package egovframework.let.materials.stock.status.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 재고현황 조회 결과(행 목록과 총수량)
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "재고현황 조회 결과")
@Getter
@Setter
public class StockStatusResultVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "행 목록")
    private List<StockStatusRowVO> rows;

    @Schema(description = "이월수량 합계(단위가 달라도 단순 합계)", example = "100")
    private BigDecimal totalCarryQty;

    @Schema(description = "입고수량 합계", example = "50")
    private BigDecimal totalInQty;

    @Schema(description = "출고수량 합계", example = "30")
    private BigDecimal totalOutQty;

    @Schema(description = "재고수량 합계(단위가 달라도 단순 합계)", example = "235138")
    private BigDecimal totalQty;
}
