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

    @Schema(description = "생산일자(포장일자). null이면 기존 값 유지. 배합일자·계량일자보다 이전으로는 바꿀 수 없음",
            example = "2026-12-12")
    private LocalDate productionDt;

    @Schema(description = "생산일자를 바꿀 때 연결된 배치가 있으면 반드시 지정: "
            + "PACKAGE_ONLY(이 포장계획만 변경) | CASCADE(연결된 배치와 그 배치의 다른 포장계획도 같은 날짜로 함께 변경)",
            example = "PACKAGE_ONLY")
    private String applyScope;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "Y면 생산실적입력 대상에서 제외(선택 행 삭제와는 별개). null이면 기존 값 유지", example = "N")
    private String cancelAt;

    @Schema(description = "Y면 외주발주 대상(체크만, 연동은 추후). null이면 기존 값 유지", example = "N")
    private String outsourcedAt;
}
