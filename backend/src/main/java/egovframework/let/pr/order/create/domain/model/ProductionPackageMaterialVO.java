package egovframework.let.pr.order.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 포장재 소요량(포장계획 기준) 조회 결과 모델. */
@Schema(description = "포장재 소요량 조회 결과 모델")
@Getter
@Setter
public class ProductionPackageMaterialVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "포장재 계획 ID")
    private Long productionPackageMaterialId;

    @Schema(description = "포장계획 ID")
    private Long productionPackageId;

    @Schema(description = "포장계획 문서번호")
    private String packageNo;

    @Schema(description = "완제품 품목명(포장계획 기준 표시용)")
    private String packageMaterialName;

    @Schema(description = "포장재 품목 ID")
    private Long materialId;

    @Schema(description = "포장재 품번")
    private String materialCode;

    @Schema(description = "포장재 품목명")
    private String materialName;

    @Schema(description = "규격")
    private String materialSpec;

    @Schema(description = "BOM 구분")
    private String bomType;

    @Schema(description = "EA당 소요량")
    private BigDecimal requiredQty;

    @Schema(description = "계획소요량 = EA당 소요량 × 포장계획 EA수량")
    private BigDecimal plannedQty;

    @Schema(description = "단위")
    private String unit;

    @Schema(description = "비고")
    private String remark;
}
