package egovframework.let.materials.stock.opening.domain.model;

import java.io.Serializable;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 기초재고 엑셀 검증 결과
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "기초재고 엑셀 검증 결과")
@Getter
@Setter
public class StockOpeningImportResultVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "엑셀 행별 검증 결과(요청과 같은 순서)")
    private List<StockOpeningImportResultRowVO> rows;
}
