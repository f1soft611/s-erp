package egovframework.let.materials.outbound.status.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 출고의뢰별출고현황 검색 조건 VO 클래스.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
@Schema(description = "출고의뢰별출고현황 검색 조건")
@Getter
@Setter
public class PurchaseOutboundStatusSearchVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "빠른 검색어 (의뢰번호/요청자/품목 부분일치)", example = "MQ-2026")
    private String keyword;

    @Schema(description = "의뢰일 시작 (yyyy-MM-dd, 필수)", example = "2026-11-01")
    private String requestDtFrom;

    @Schema(description = "의뢰일 종료 (yyyy-MM-dd, 필수)", example = "2026-11-30")
    private String requestDtTo;

    @Schema(description = "의뢰번호 부분일치")
    private String requestNo;

    @Schema(description = "요청자명 부분일치")
    private String requesterKeyword;

    @Schema(description = "품목코드·품목명 부분일치")
    private String materialKeyword;

    @Schema(description = "상태 조회 (ACTIVE 정상(기본)/CANCELED 취소/ALL 전체)")
    private String status;

    @Schema(description = "출고 진행 (NONE 미출고/PARTIAL 부분출고/DONE 출고완료, 비우면 전체)")
    private String progress;
}
