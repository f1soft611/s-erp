package egovframework.let.materials.stock.status.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 재고현황 행(보기 단위에 따라 LOT·품목·창고 단위)
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "재고현황 행")
@Getter
@Setter
public class StockStatusRowVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "창고 ID(품목별 합산에서는 null)", example = "1")
    private Long warehouseId;

    @Schema(description = "창고명", example = "원자재창고")
    private String warehouseName;

    @Schema(description = "Location 코드(LOT별 보기에서만, 미지정 '')", example = "A-01")
    private String locationCode;

    @Schema(description = "Location명", example = "A구역 1단")
    private String locationName;

    @Schema(description = "품목 ID", example = "12")
    private Long materialId;

    @Schema(description = "품목 코드", example = "RM-001")
    private String materialCode;

    @Schema(description = "품목명", example = "밀가루")
    private String materialName;

    @Schema(description = "규격", example = "20kg")
    private String materialSpec;

    @Schema(description = "단위", example = "EA")
    private String unit;

    @Schema(description = "LOT ID(LOT별 보기에서만)", example = "100")
    private Long lotId;

    @Schema(description = "LOT번호(LOT별 보기에서만)", example = "AB26120501")
    private String lotNo;

    @Schema(description = "제조일", example = "2026-12-01")
    private LocalDate manufactureDt;

    @Schema(description = "소비기한(합산 보기에서는 재고 있는 LOT 중 가장 빠른 값)", example = "2027-12-01")
    private LocalDate expireDt;

    @Schema(description = "소비기한 상태(NONE/NORMAL/NEAR/EXPIRED)", example = "NORMAL")
    private String expireStatus;

    @Schema(description = "이월수량(조회 시작일 이전 누계, 시작일이 없으면 0)", example = "100")
    private BigDecimal carryQty;

    @Schema(description = "입고수량(기간 내 증가 유형, 취소는 상계)", example = "50")
    private BigDecimal inQty;

    @Schema(description = "출고수량(기간 내 감소 유형, 취소는 상계)", example = "30")
    private BigDecimal outQty;

    @Schema(description = "재고수량(조회 종료일까지 누계, 종료일이 없으면 현재고)", example = "120")
    private BigDecimal stockQty;

    @Schema(description = "합산된 LOT 수", example = "3")
    private Integer lotCount;
}
