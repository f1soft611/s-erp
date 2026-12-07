package egovframework.let.materials.stock.opening.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 기초재고 상세 응답 모델
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "기초재고 상세 응답 모델")
@Getter
@Setter
public class StockOpeningDetailVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "기초재고 상세 ID", example = "500")
    private Long stockOpeningDetailId;

    @Schema(description = "기초재고 ID", example = "200")
    private Long stockOpeningId;

    @Schema(description = "순번", example = "1")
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

    @Schema(description = "품목의 LOT 관리 여부(Y/N)", example = "Y")
    private String lotManagementAt;

    @Schema(description = "창고 ID", example = "5")
    private Long warehouseId;

    @Schema(description = "창고 이름")
    private String warehouseName;

    @Schema(description = "Location 코드(미지정은 빈 문자열)", example = "A-01")
    private String locationCode;

    @Schema(description = "Location 이름")
    private String locationName;

    @Schema(description = "기초재고 수량", example = "120")
    private BigDecimal openingQty;

    @Schema(description = "제조일", example = "2026-10-01")
    private LocalDate manufactureDt;

    @Schema(description = "소비기한", example = "2027-10-01")
    private LocalDate expireDt;

    @Schema(description = "LOT ID", example = "9")
    private Long lotId;

    @Schema(description = "LOT 번호", example = "R2026C50001")
    private String lotNo;

    @Schema(description = "비고")
    private String remark;
}
