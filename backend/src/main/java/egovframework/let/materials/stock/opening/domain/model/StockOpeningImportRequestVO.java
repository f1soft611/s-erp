package egovframework.let.materials.stock.opening.domain.model;

import java.io.Serializable;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 기초재고 엑셀 검증 요청
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "기초재고 엑셀 검증 요청")
@Getter
@Setter
public class StockOpeningImportRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "엑셀 행 목록(최대 1000행)")
    private List<StockOpeningImportRowVO> rows;
}
