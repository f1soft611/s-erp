package egovframework.let.pr.order.batch.domain.model;

import java.io.Serializable;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 배합계획·계량계획 미리보기 결과 모델. DB에는 아무것도 반영하지 않는 계산 결과만 담는다.
 *
 * @author S-ERP
 * @since 2026.12.11
 * @version 1.0
 */
@Schema(description = "배합계획·계량계획 미리보기 결과 모델")
@Getter
@Setter
public class ProductionBatchPreviewResultVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "품군별 예상 배합계획 묶음")
    private List<GroupPreview> groups;

    @Schema(description = "예상 계량계획(BOM소요량), 원자재+부자재 병합")
    private List<ProductionMaterialSummaryVO> materialSummary;

    @Getter
    @Setter
    public static class GroupPreview implements Serializable {
        private static final long serialVersionUID = 1L;

        @Schema(description = "품군(반제품) 품목 ID")
        private Long groupMaterialId;

        @Schema(description = "품군 품목명")
        private String groupMaterialName;

        @Schema(description = "묶인 포장계획 건수")
        private Integer packageCount;

        @Schema(description = "예상 총 수량(기준에 따라 판수·개수·중량). blocked면 null")
        private java.math.BigDecimal totalQty;

        @Schema(description = "배합기준: PLATE(판)·COUNT(개수)·WEIGHT(중량)")
        private String qtyBasis;

        @Schema(description = "표시용 단위 라벨")
        private String qtyUnit;

        @Schema(description = "true면 판당수량·작업표준서 등이 없어 실제로 생성할 수 없음")
        private Boolean blocked;

        @Schema(description = "blocked 사유")
        private String blockedReason;
    }
}
