package egovframework.let.materials.stock.status.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 재고현황 조회 조건
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "재고현황 조회 조건")
@Getter
@Setter
public class StockStatusSearchVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "보기 단위(LOT/ITEM/WAREHOUSE_ITEM)", example = "LOT")
    private String groupBy;

    @Schema(description = "창고 ID", example = "1")
    private Long warehouseId;

    @Schema(description = "Location 코드", example = "A-01")
    private String locationCode;

    @Schema(description = "품목 코드·명 검색어", example = "밀가루")
    private String materialKeyword;

    @Schema(description = "LOT번호 검색어", example = "AB20261205")
    private String lotNo;

    @Schema(description = "소비기한 시작일(yyyy-MM-dd)", example = "2026-12-01")
    private String expireFrom;

    @Schema(description = "소비기한 종료일(yyyy-MM-dd)", example = "2026-12-31")
    private String expireTo;

    @Schema(description = "조회기간 시작일(yyyy-MM-dd, 수불일자 기준)", example = "2026-12-01")
    private String periodFrom;

    @Schema(description = "조회기간 종료일(yyyy-MM-dd, 수불일자 기준)", example = "2026-12-31")
    private String periodTo;

    @Schema(description = "재고 0 포함 여부", example = "false")
    private boolean includeZero;

    @Schema(description = "임박 기준일수(기본 30)", example = "30")
    private Integer nearDays;
}
