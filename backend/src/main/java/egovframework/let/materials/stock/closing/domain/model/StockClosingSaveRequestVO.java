package egovframework.let.materials.stock.closing.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 재고입출마감 지정 요청 모델
 *
 * @author S-ERP
 * @since 2026.12.07
 * @version 1.0
 */
@Schema(description = "재고입출마감 지정 요청")
@Getter
@Setter
public class StockClosingSaveRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "마감 값: 일마감 yyyy-MM-dd, 월마감 yyyy-MM, 년마감 yyyy", example = "2026-11")
    private String closingValue;

    @Schema(description = "비고(500자 이하)")
    private String remark;
}
