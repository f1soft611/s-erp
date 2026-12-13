package egovframework.let.pr.order.batch.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 소요량(BOM) 탭 병합 조회 결과 모델(원자재+포장재). */
@Schema(description = "소요량(BOM) 탭 병합 조회 결과 모델")
@Getter
@Setter
public class ProductionMaterialSummaryVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "구분: 원자재 / 부자재", example = "원자재")
    private String category;

    @Schema(description = "원천 문서번호(배치 PB 또는 포장계획 PP)")
    private String sourceNo;

    @Schema(description = "원천 표시명(품군명 또는 완제품명)")
    private String sourceName;

    @Schema(description = "품목 ID")
    private Long materialId;

    @Schema(description = "품번")
    private String materialCode;

    @Schema(description = "품목명")
    private String materialName;

    @Schema(description = "규격")
    private String materialSpec;

    @Schema(description = "단위")
    private String unit;

    @Schema(description = "계획소요량")
    private BigDecimal plannedQty;

    @Schema(description = "비고")
    private String remark;
}
