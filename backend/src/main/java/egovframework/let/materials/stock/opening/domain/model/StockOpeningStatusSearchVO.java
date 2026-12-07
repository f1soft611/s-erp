package egovframework.let.materials.stock.opening.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 기초재고현황 검색 조건
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "기초재고현황 검색 조건")
@Getter
@Setter
public class StockOpeningStatusSearchVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "통합검색어 (문서번호/품목코드/품목명 부분일치)", example = "SB-2026")
    private String keyword;

    @Schema(description = "기준일 시작 (yyyy-MM-dd, 필수)", example = "2026-12-01")
    private String openingDtFrom;

    @Schema(description = "기준일 종료 (yyyy-MM-dd, 필수)", example = "2026-12-31")
    private String openingDtTo;

    @Schema(description = "상태 조회 (ACTIVE 정상(기본)/CANCELED 취소/ALL 전체)", example = "ACTIVE")
    private String status;
}
