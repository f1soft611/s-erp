package egovframework.let.materials.outbound.create.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 출고 행의 LOT 검증용 LOT 마스터 참조 모델
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "출고 LOT 검증용 LOT 마스터 참조 모델")
@Getter
@Setter
public class PurchaseOutboundLotRefVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "LOT ID", example = "900")
    private Long lotId;

    @Schema(description = "품목 ID", example = "101")
    private Long materialId;

    @Schema(description = "LOT 번호")
    private String lotNo;
}
