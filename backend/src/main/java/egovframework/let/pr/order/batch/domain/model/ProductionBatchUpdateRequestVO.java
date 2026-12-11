package egovframework.let.pr.order.batch.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 배치 판수 수정 요청 모델. */
@Schema(description = "배치 판수 수정 요청 모델")
@Getter
@Setter
public class ProductionBatchUpdateRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "배치수량(기준에 따라 판수·개수·중량 중 하나)", example = "10")
    private BigDecimal batchQty;

    @Schema(description = "Y면 생산실적입력 대상에서 제외. null이면 기존 값 유지", example = "N")
    private String cancelAt;
}
