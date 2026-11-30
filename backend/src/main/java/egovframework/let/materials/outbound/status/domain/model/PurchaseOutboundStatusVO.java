package egovframework.let.materials.outbound.status.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 출고의뢰별출고현황 한 행(의뢰 상세 1건) VO 클래스.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
@Schema(description = "출고의뢰별출고현황 행")
@Getter
@Setter
public class PurchaseOutboundStatusVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "출고의뢰 ID")
    private Long purchaseOutboundRequestId;

    @Schema(description = "출고의뢰 상세 ID")
    private Long purchaseOutboundRequestDetailId;

    @Schema(description = "의뢰번호", example = "MQ-20261124-0001")
    private String requestNo;

    @Schema(description = "의뢰일")
    private String requestDt;

    @Schema(description = "요청자명")
    private String requesterName;

    @Schema(description = "요청부서명")
    private String requestDeptName;

    @Schema(description = "상태 (ACTIVE 정상/CANCELED 취소)")
    private String status;

    @Schema(description = "순번")
    private Integer lineNo;

    @Schema(description = "품목코드")
    private String materialCode;

    @Schema(description = "품목명")
    private String materialName;

    @Schema(description = "규격")
    private String materialSpec;

    @Schema(description = "단위")
    private String unit;

    @Schema(description = "요청량")
    private BigDecimal requestQty;

    @Schema(description = "출고량 합계(정상 출고만)")
    private BigDecimal outboundQty;

    @Schema(description = "미출고량")
    private BigDecimal remainQty;

    @Schema(description = "출고 진행 (NONE/PARTIAL/DONE)")
    private String progress;

    @Schema(description = "불출요청일")
    private String outRequestDt;

    @Schema(description = "사용용도 코드")
    private String useType;

    @Schema(description = "사용용도명")
    private String useTypeName;

    @Schema(description = "의뢰마감 (Y/N)")
    private String closeAt;

    @Schema(description = "행 비고")
    private String requestRemark;
}
