package egovframework.let.materials.stock.status.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 재고 수불 이력 행
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "재고 수불 이력 행")
@Getter
@Setter
public class StockLedgerRowVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "수불 이력 ID", example = "10")
    private Long ledgerId;

    @Schema(description = "수불일자", example = "2026-12-05")
    private LocalDate postingDt;

    @Schema(description = "입출 유형", example = "OPENING")
    private String ioType;

    @Schema(description = "입출 유형명", example = "기초재고")
    private String ioTypeName;

    @Schema(description = "부호(+1/-1)", example = "1")
    private Integer ioSign;

    @Schema(description = "수량(양수)", example = "10")
    private BigDecimal ioQty;

    @Schema(description = "부호 적용 수량", example = "10")
    private BigDecimal signedQty;

    @Schema(description = "누적 수량(조회 범위 안에서)", example = "10")
    private BigDecimal runningQty;

    @Schema(description = "Location 코드", example = "")
    private String locationCode;

    @Schema(description = "LOT번호", example = "AB26120501")
    private String lotNo;

    @Schema(description = "원천 문서 종류", example = "STOCK_OPENING")
    private String sourceType;

    @Schema(description = "원천 문서 번호", example = "SB-20261205-0001")
    private String sourceNo;

    @Schema(description = "반대분개이면 원 이력 ID", example = "9")
    private Long reverseOf;

    @Schema(description = "이동 대상 종류(RECEIPT/OUTBOUND_REQUEST/OPENING, 없으면 null)", example = "OPENING")
    private String linkType;

    @Schema(description = "이동 대상 ID", example = "200")
    private Long linkId;

    @Schema(description = "출고 근거일 때 출고 ID(출고 문서로 이동용, 아니면 null)", example = "7")
    private Long linkOutboundId;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "기록 시각", example = "2026-12-05 15:05")
    private String createdAt;
}
