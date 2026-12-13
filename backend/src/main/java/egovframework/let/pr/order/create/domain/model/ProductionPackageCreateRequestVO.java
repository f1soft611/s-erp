package egovframework.let.pr.order.create.domain.model;

import java.io.Serializable;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 포장계획 여러 행 일괄 저장 요청 모델.
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
@Schema(description = "포장계획 여러 행 일괄 저장 요청 모델")
@Getter
@Setter
public class ProductionPackageCreateRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "저장할 포장계획 행 목록")
    private List<ProductionPackageSaveRowVO> rows;
}
