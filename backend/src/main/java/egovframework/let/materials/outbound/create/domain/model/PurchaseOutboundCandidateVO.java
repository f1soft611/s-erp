package egovframework.let.materials.outbound.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 출고 대상 의뢰 품목 응답 모델
 *
 * @author S-ERP
 * @since 2026.11.25
 * @version 1.0
 */
@Schema(description = "출고 대상 의뢰 품목 응답 모델")
@Getter
@Setter
public class PurchaseOutboundCandidateVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "자재출고의뢰 상세 ID", example = "400")
    private Long purchaseOutboundRequestDetailId;

    @Schema(description = "자재출고의뢰번호", example = "MQ-20261124-0001")
    private String requestNo;

    @Schema(description = "의뢰일", example = "2026-11-24")
    private LocalDate requestDt;

    @Schema(description = "요청자 이름")
    private String requesterName;

    @Schema(description = "요청부서 이름")
    private String requestDeptName;

    @Schema(description = "의뢰 순번", example = "1")
    private Integer lineNo;

    @Schema(description = "품목 ID", example = "101")
    private Long materialId;

    @Schema(description = "품목코드")
    private String materialCode;

    @Schema(description = "품목명")
    private String materialName;

    @Schema(description = "규격")
    private String materialSpec;

    @Schema(description = "단위")
    private String unit;

    @Schema(description = "의뢰수량", example = "10")
    private BigDecimal requestQty;

    @Schema(description = "기출고 합계", example = "4")
    private BigDecimal outboundQty;

    @Schema(description = "출고 잔량", example = "6")
    private BigDecimal remainQty;

    @Schema(description = "불출요청일", example = "2026-11-25")
    private LocalDate outRequestDt;

    @Schema(description = "의뢰 창고 ID", example = "5")
    private Long warehouseId;

    @Schema(description = "의뢰 창고 이름")
    private String warehouseName;

    @Schema(description = "사용용도 이름")
    private String useTypeName;

    @Schema(description = "비고(의뢰)")
    private String requestRemark;
}
