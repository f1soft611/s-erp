package egovframework.let.pr.order.batch.domain.model;

import java.io.Serializable;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 공정계획(배치) 생성 요청 모델. 품군별로 대상 포장계획과 배치수를 받는다.
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
@Schema(description = "공정계획(배치) 생성 요청 모델")
@Getter
@Setter
public class ProductionBatchGenerateRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "품군별 생성 그룹 목록")
    private List<GroupRequest> groups;

    @Getter
    @Setter
    public static class GroupRequest implements Serializable {
        private static final long serialVersionUID = 1L;

        @Schema(description = "품군(반제품) 품목 ID")
        private Long groupMaterialId;

        @Schema(description = "이 품군에 속한 포장계획 ID 목록(체크된 행)")
        private List<Long> packageIds;

        @Schema(description = "배치수(사용자 입력, 1 이상)", example = "4")
        private Integer batchCount;
    }
}
