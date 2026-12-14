package egovframework.let.pr.order.batch.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 원자재 계량계획(배치 기준) 조회 결과 모델. */
@Schema(description = "원자재 계량계획 조회 결과 모델")
@Getter
@Setter
public class ProductionBatchMaterialVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "원자재 계획 ID")
    private Long productionBatchMaterialId;

    @Schema(description = "배치 ID")
    private Long productionBatchId;

    @Schema(description = "배치 문서번호")
    private String batchNo;

    @Schema(description = "품군 품목명(배치 기준 표시용)")
    private String groupMaterialName;

    @Schema(description = "원자재 품목 ID")
    private Long materialId;

    @Schema(description = "원자재 품번")
    private String materialCode;

    @Schema(description = "원자재 품목명")
    private String materialName;

    @Schema(description = "규격")
    private String materialSpec;

    @Schema(description = "BOM 구분")
    private String bomType;

    @Schema(description = "배합비 함량(%)")
    private BigDecimal contentPercent;

    @Schema(description = "1판 기준 투입중량")
    private BigDecimal contentWeight;

    @Schema(description = "계획소요량 = 1판 기준 투입중량 × 배치 판수")
    private BigDecimal plannedQty;

    @Schema(description = "단위")
    private String unit;

    @Schema(description = "투입순서")
    private String inputOrder;

    @Schema(description = "비고")
    private String remark;
}
