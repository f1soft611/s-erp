package egovframework.let.stock.closing.domain.model;

import java.io.Serializable;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 재고입출마감 이력 1행 응답 모델
 *
 * @author S-ERP
 * @since 2026.12.07
 * @version 1.0
 */
@Schema(description = "재고입출마감 이력")
@Getter
@Setter
public class StockClosingVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "마감 이력 ID", example = "1")
    private Long closingId;

    @Schema(description = "테넌트 ID", example = "1")
    private Long tenantId;

    @Schema(description = "CLOSE 마감 지정 / RELEASE 마감 해제", example = "CLOSE")
    private String actionType;

    @Schema(description = "지정 당시 마감 기준(day/month/year)", example = "month")
    private String closingType;

    @Schema(description = "입력 값(yyyy-MM-dd / yyyy-MM / yyyy)", example = "2026-11")
    private String closingValue;

    @Schema(description = "제한 기준일(포함)", example = "2026-11-30")
    private LocalDate closingDt;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "처리자 로그인 ID", example = "admin")
    private String createdBy;

    @Schema(description = "처리자 사용자명", example = "홍길동")
    private String createdByName;

    @Schema(description = "처리일시", example = "2026-12-07 17:30:00")
    private String createdAt;
}
