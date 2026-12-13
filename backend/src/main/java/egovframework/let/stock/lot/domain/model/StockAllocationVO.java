package egovframework.let.stock.lot.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * FEFO 분할 제안의 한 행(Location·LOT별 배정 수량) 응답 모델
 *
 * @author S-ERP
 * @since 2026.12.09
 * @version 1.0
 */
@Schema(description = "재고 LOT FEFO 배정 행 응답 모델")
@Getter
@Setter
public class StockAllocationVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "Location 코드(미지정은 빈 문자열)")
    private String locationCode;

    @Schema(description = "LOT ID", example = "900")
    private Long lotId;

    @Schema(description = "배정 수량", example = "70")
    private BigDecimal qty;
}
