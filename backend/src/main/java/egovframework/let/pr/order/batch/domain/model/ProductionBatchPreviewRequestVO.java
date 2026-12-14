package egovframework.let.pr.order.batch.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 배합계획·계량계획 미리보기 요청 모델. 저장하지 않고 체크된 포장계획(저장 전 담긴 행 포함)만으로 계산한다.
 *
 * @author S-ERP
 * @since 2026.12.11
 * @version 1.0
 */
@Schema(description = "배합계획·계량계획 미리보기 요청 모델")
@Getter
@Setter
public class ProductionBatchPreviewRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "미리볼 포장계획(체크된 행) 목록")
    private List<RowRequest> rows;

    @Getter
    @Setter
    public static class RowRequest implements Serializable {
        private static final long serialVersionUID = 1L;

        @Schema(description = "완제품(품규) 품목 ID")
        private Long materialId;

        @Schema(description = "생산량(EA)")
        private BigDecimal qtyEa;
    }
}
