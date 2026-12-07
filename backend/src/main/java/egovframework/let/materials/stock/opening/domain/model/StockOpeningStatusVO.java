package egovframework.let.materials.stock.opening.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 기초재고현황 행(상세 1건당 1행)
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "기초재고현황 행(상세 1건당 1행)")
@Getter
@Setter
public class StockOpeningStatusVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "기초재고 ID", example = "200")
    private Long stockOpeningId;

    @Schema(description = "기초재고 상세 ID", example = "500")
    private Long stockOpeningDetailId;

    @Schema(description = "기초재고 번호", example = "SB-20261205-0001")
    private String openingNo;

    @Schema(description = "기준일", example = "2026-12-05")
    private LocalDate openingDt;

    @Schema(description = "사용 여부 (N이면 취소)", example = "Y")
    private String useAt;

    @Schema(description = "순번", example = "1")
    private Integer lineNo;

    @Schema(description = "창고 이름")
    private String warehouseName;

    @Schema(description = "Location 코드(미지정은 빈 문자열)")
    private String locationCode;

    @Schema(description = "Location 이름")
    private String locationName;

    @Schema(description = "품목코드")
    private String materialCode;

    @Schema(description = "품목명")
    private String materialName;

    @Schema(description = "규격")
    private String materialSpec;

    @Schema(description = "단위")
    private String unit;

    @Schema(description = "LOT 번호")
    private String lotNo;

    @Schema(description = "제조일")
    private LocalDate manufactureDt;

    @Schema(description = "소비기한")
    private LocalDate expireDt;

    @Schema(description = "기초재고 수량")
    private BigDecimal openingQty;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "등록자 이름")
    private String createdByName;

    @Schema(description = "등록일시", example = "2026-12-05 11:30")
    private String createdAt;
}
