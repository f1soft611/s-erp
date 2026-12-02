package egovframework.let.materials.outbound.request.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import egovframework.let.system.history.change.service.HistoryIgnore;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 자재출고의뢰 상세 응답을 전달하는 VO 클래스.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
@Schema(description = "자재출고의뢰 상세 응답 모델")
@Getter
@Setter
public class PurchaseOutboundRequestDetailVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "자재출고의뢰 상세 ID", example = "400")
    private Long purchaseOutboundRequestDetailId;

    @Schema(description = "자재출고의뢰 ID", example = "300")
    private Long purchaseOutboundRequestId;

    @Schema(description = "순번", example = "1")
    private Integer lineNo;

    @Schema(description = "품목 ID", example = "101")
    private Long materialId;

    @Schema(description = "품목코드", example = "3001587")
    private String materialCode;

    @Schema(description = "품목명", example = "OPP 테이프(블랙)")
    private String materialName;

    @Schema(description = "규격")
    private String materialSpec;

    @Schema(description = "단위", example = "BOX")
    private String unit;

    @Schema(description = "요청수량", example = "10")
    private BigDecimal requestQty;

    @Schema(description = "불출요청일", example = "2026-11-25")
    private LocalDate outRequestDt;

    @Schema(description = "출고 대상 창고 ID", example = "5")
    private Long warehouseId;

    @Schema(description = "출고 대상 창고 이름", example = "원재료창고")
    private String warehouseName;

    @Schema(description = "사용용도 코드", example = "PRODUCTION")
    private String useType;

    @Schema(description = "사용용도 이름", example = "생산")
    private String useTypeName;

    @Schema(description = "비고(요청)")
    private String requestRemark;

    @Schema(description = "의뢰마감 여부 (Y/N)", example = "N")
    private String closeAt;

    @Schema(description = "정상 출고 합계 (출고 이력이 있으면 행을 수정·삭제할 수 없다)", example = "0")
    @HistoryIgnore
    private BigDecimal outboundQty;
}
