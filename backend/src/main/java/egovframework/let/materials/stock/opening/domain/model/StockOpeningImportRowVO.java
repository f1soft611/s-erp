package egovframework.let.materials.stock.opening.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 기초재고 엑셀 검증 요청 행
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "기초재고 엑셀 검증 요청 행")
@Getter
@Setter
public class StockOpeningImportRowVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "엑셀 행 번호", example = "2")
    private Integer sourceRowNumber;

    @Schema(description = "창고코드", example = "WH01")
    private String warehouseCode;

    @Schema(description = "Location 코드. 비우면 품목+창고 기본 위치", example = "A-01")
    private String locationCode;

    @Schema(description = "품목코드", example = "000006")
    private String materialCode;

    @Schema(description = "수량(문자열)", example = "120")
    private String openingQty;

    @Schema(description = "제조일 (yyyy-MM-dd)", example = "2026-10-01")
    private String manufactureDt;

    @Schema(description = "비고")
    private String remark;
}
