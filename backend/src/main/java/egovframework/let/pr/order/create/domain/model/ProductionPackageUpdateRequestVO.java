package egovframework.let.pr.order.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 포장계획 단건 수정 요청 모델(수량·납기일·비고만 수정 가능).
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
@Schema(description = "포장계획 단건 수정 요청 모델")
@Getter
@Setter
public class ProductionPackageUpdateRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "생산량(EA)", example = "4000")
    private BigDecimal qtyEa;

    @Schema(description = "납기일", example = "2026-12-11")
    private LocalDate deliveryDt;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "Y면 생산실적입력 대상에서 제외(선택 행 삭제와는 별개). null이면 기존 값 유지", example = "N")
    private String cancelAt;

    @Schema(description = "Y면 외주발주 대상(체크만, 연동은 추후). null이면 기존 값 유지", example = "N")
    private String outsourcedAt;
}
