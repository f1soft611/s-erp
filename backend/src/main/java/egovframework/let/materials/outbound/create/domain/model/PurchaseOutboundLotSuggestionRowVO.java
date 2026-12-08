package egovframework.let.materials.outbound.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * FEFO 분할 제안의 한 행 응답 모델
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "FEFO 분할 제안 행 응답 모델")
@Getter
@Setter
public class PurchaseOutboundLotSuggestionRowVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "LOT ID", example = "900")
    private Long lotId;

    @Schema(description = "LOT 번호")
    private String lotNo;

    @Schema(description = "Location 코드(미지정은 빈 문자열)")
    private String locationCode;

    @Schema(description = "제안 출고수량", example = "4")
    private BigDecimal outboundQty;

    @Schema(description = "그 LOT·Location의 현재고", example = "12")
    private BigDecimal stockQty;

    @Schema(description = "제조일")
    private LocalDate manufactureDt;

    @Schema(description = "소비기한")
    private LocalDate expireDt;
}
