package egovframework.let.materials.stock.opening.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 기초재고 상세 저장 요청 모델
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "기초재고 상세 저장 요청 모델")
@Getter
@Setter
public class StockOpeningDetailSaveRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "기초재고 상세 ID. 신규 행은 null", example = "500")
    private Long stockOpeningDetailId;

    @Schema(description = "품목 ID. 저장된 행은 변경할 수 없다", example = "101")
    private Long materialId;

    @Schema(description = "창고 ID", example = "5")
    private Long warehouseId;

    @Schema(description = "Location 코드. null이면 품목+창고 기본 위치, 빈 문자열이면 미지정", example = "A-01")
    private String locationCode;

    @Schema(description = "기초재고 수량(0보다 커야 함)", example = "120")
    private BigDecimal openingQty;

    @Schema(description = "제조일. 저장된 행은 변경할 수 없다", example = "2026-10-01")
    private LocalDate manufactureDt;

    @Schema(description = "비고")
    private String remark;
}
