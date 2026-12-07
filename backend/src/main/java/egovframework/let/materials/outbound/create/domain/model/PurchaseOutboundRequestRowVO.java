package egovframework.let.materials.outbound.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 출고 검증용 의뢰 상세 상태 모델
 *
 * @author S-ERP
 * @since 2026.11.25
 * @version 1.0
 */
@Schema(description = "출고 검증용 의뢰 상세 상태 모델")
@Getter
@Setter
public class PurchaseOutboundRequestRowVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "자재출고의뢰 상세 ID")
    private Long purchaseOutboundRequestDetailId;

    @Schema(description = "의뢰 품목 ID")
    private Long materialId;

    @Schema(description = "자재출고의뢰번호")
    private String requestNo;

    @Schema(description = "의뢰 순번")
    private Integer lineNo;

    @Schema(description = "의뢰수량")
    private BigDecimal requestQty;

    @Schema(description = "불출요청일")
    private LocalDate outRequestDt;

    @Schema(description = "의뢰마감 여부")
    private String closeAt;

    @Schema(description = "검증 중인 출고를 제외한 정상 출고 합계")
    private BigDecimal otherOutboundQty;
}
