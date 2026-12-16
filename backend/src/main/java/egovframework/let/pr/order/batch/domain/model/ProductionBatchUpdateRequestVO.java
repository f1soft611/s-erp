package egovframework.let.pr.order.batch.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 배치 판수·일정 수정 요청 모델. */
@Schema(description = "배치 판수·일정 수정 요청 모델")
@Getter
@Setter
public class ProductionBatchUpdateRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "배치수량(기준에 따라 판수·개수·중량 중 하나)", example = "10")
    private BigDecimal batchQty;

    @Schema(description = "Y면 생산실적입력 대상에서 제외. null이면 기존 값 유지", example = "N")
    private String cancelAt;

    @Schema(description = "배합일자. null이면 기존 값 유지. 연결된 포장계획의 포장일자보다 늦게는 바꿀 수 없음",
            example = "2026-12-11")
    private LocalDate productionDt;

    @Schema(description = "계량일자. null이면 기존 값 유지. 배합일자보다 늦게는 바꿀 수 없음", example = "2026-12-11")
    private LocalDate weighingDt;
}
