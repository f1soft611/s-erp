package egovframework.let.materials.outbound.status.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 출고의뢰의 출고 이력 한 행 VO 클래스.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
@Schema(description = "출고의뢰별 출고 이력 행")
@Getter
@Setter
public class PurchaseOutboundHistoryVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "출고 ID")
    private Long purchaseOutboundId;

    @Schema(description = "출고번호", example = "MO-20261125-0001")
    private String outboundNo;

    @Schema(description = "출고일")
    private String outboundDt;

    @Schema(description = "출고담당자명")
    private String outbounderName;

    @Schema(description = "상태 (ACTIVE 정상/CANCELED 취소)")
    private String status;

    @Schema(description = "의뢰 상세 순번")
    private Integer requestLineNo;

    @Schema(description = "품목코드")
    private String materialCode;

    @Schema(description = "품목명")
    private String materialName;

    @Schema(description = "출고량")
    private BigDecimal outboundQty;

    @Schema(description = "출고창고명")
    private String warehouseName;

    @Schema(description = "LOT 번호(재고 연결 이전 행은 null)")
    private String lotNo;

    @Schema(description = "Location 코드(미지정은 빈 문자열, 재고 연결 이전 행은 null)")
    private String locationCode;

    @Schema(description = "LOT 소비기한(yyyy-MM-dd, LOT 없으면 null)")
    private String expireDt;

    @Schema(description = "LOT 제조일(yyyy-MM-dd, LOT 없으면 null)")
    private String manufactureDt;

    @Schema(description = "행 비고")
    private String remark;
}
