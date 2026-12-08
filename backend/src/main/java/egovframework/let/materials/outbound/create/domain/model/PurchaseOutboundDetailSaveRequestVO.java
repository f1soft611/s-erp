package egovframework.let.materials.outbound.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 자재출고 상세 저장 요청 모델
 *
 * @author S-ERP
 * @since 2026.11.25
 * @version 1.0
 */
@Schema(description = "자재출고 상세 저장 요청 모델")
@Getter
@Setter
public class PurchaseOutboundDetailSaveRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "기존 출고 상세 ID (신규 행은 null)", example = "500")
    private Long purchaseOutboundDetailId;

    @Schema(description = "출고할 자재출고의뢰 상세 ID", example = "400")
    private Long purchaseOutboundRequestDetailId;

    @Schema(description = "출고수량", example = "4")
    private BigDecimal outboundQty;

    @Schema(description = "출고 창고 ID", example = "5")
    private Long warehouseId;

    @Schema(description = "출고 Location 코드(WMS 꺼짐이면 무시, 빈 문자열은 미지정)")
    private String locationCode;

    @Schema(description = "출고 LOT ID(신규 행 필수)", example = "900")
    private Long lotId;

    @Schema(description = "비고")
    private String remark;
}
