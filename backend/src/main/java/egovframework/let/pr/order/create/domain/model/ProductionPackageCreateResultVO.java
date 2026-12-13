package egovframework.let.pr.order.create.domain.model;

import java.io.Serializable;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 포장계획 일괄 저장 결과(생성된 행 + 잔량 초과 경고 행 번호). */
@Schema(description = "포장계획 일괄 저장 결과 모델")
@Getter
@Setter
public class ProductionPackageCreateResultVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "생성된 포장계획 행")
    private List<ProductionPackageVO> items;

    @Schema(description = "저장 후 수주 잔량을 넘긴 행 번호(1부터, 경고용, 저장은 막지 않음)")
    private List<Integer> overProducedLineNos;
}
