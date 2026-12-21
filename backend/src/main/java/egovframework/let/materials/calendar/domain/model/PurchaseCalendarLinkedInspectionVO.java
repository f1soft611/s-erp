package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "발주상세에 연계된 검사 정보 모델")
@Getter
@Setter
public class PurchaseCalendarLinkedInspectionVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "품질검사 ID")
    private Long qualityInspectionId;

    @Schema(description = "품질검사상세 ID")
    private Long qualityInspectionDetailId;

    @Schema(description = "검사번호")
    private String inspectionNo;

    @Schema(description = "검사일자(YYYY-MM-DD)")
    private String inspectionDt;

    @Schema(description = "합격 수량")
    private BigDecimal passQty;

    @Schema(description = "부적격 수량")
    private BigDecimal failQty;
}
