package egovframework.let.materials.outbound.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import egovframework.let.system.history.change.service.HistoryIgnore;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 자재출고 상세 응답 모델
 *
 * @author S-ERP
 * @since 2026.11.25
 * @version 1.0
 */
@Schema(description = "자재출고 상세 응답 모델")
@Getter
@Setter
public class PurchaseOutboundDetailVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "자재출고 상세 ID", example = "500")
    private Long purchaseOutboundDetailId;

    @Schema(description = "자재출고 ID", example = "200")
    private Long purchaseOutboundId;

    @Schema(description = "순번", example = "1")
    private Integer lineNo;

    @Schema(description = "자재출고의뢰 상세 ID", example = "400")
    private Long purchaseOutboundRequestDetailId;

    @Schema(description = "자재출고의뢰번호", example = "MQ-20261124-0001")
    private String requestNo;

    @Schema(description = "의뢰 순번", example = "1")
    private Integer requestLineNo;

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

    @Schema(description = "이 출고를 제외한 다른 출고 합계", example = "2")
    @HistoryIgnore
    private BigDecimal otherOutboundQty;

    @Schema(description = "이 행이 출고할 수 있는 최대 수량(의뢰수량 - 다른 출고 합계)", example = "8")
    @HistoryIgnore
    private BigDecimal remainQty;

    @Schema(description = "출고수량", example = "4")
    private BigDecimal outboundQty;

    @Schema(description = "불출요청일", example = "2026-11-25")
    private LocalDate outRequestDt;

    @Schema(description = "출고 창고 ID", example = "5")
    private Long warehouseId;

    @Schema(description = "출고 창고 이름")
    private String warehouseName;

    @Schema(description = "출고 Location 코드(미지정은 빈 문자열, 재고 연결 이전 행은 null)")
    private String locationCode;

    @Schema(description = "출고 LOT ID(재고 연결 이전 행은 null)", example = "900")
    private Long lotId;

    @Schema(description = "출고 LOT 번호(화면 표시용)")
    private String lotNo;

    @Schema(description = "사용용도 이름")
    private String useTypeName;

    @Schema(description = "의뢰마감 여부 (Y/N)", example = "N")
    @HistoryIgnore
    private String closeAt;

    @Schema(description = "비고")
    private String remark;
}
