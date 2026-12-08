package egovframework.let.materials.stock.opening.domain.model;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 기초재고 등록/수정 요청 모델
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "기초재고 등록/수정 요청 모델")
@Getter
@Setter
public class StockOpeningSaveRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "기준일(수불일자). 오늘보다 늦을 수 없다", example = "2026-12-05")
    private LocalDate openingDt;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "기초재고 상세 목록")
    private List<StockOpeningDetailSaveRequestVO> details;
}
