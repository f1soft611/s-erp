package egovframework.let.stock.opening.domain.model;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.List;

import egovframework.let.system.history.change.service.HistoryIgnore;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 기초재고 헤더와 상세 응답 모델
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "기초재고 헤더와 상세 응답 모델")
@Getter
@Setter
public class StockOpeningVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "기초재고 ID", example = "200")
    private Long stockOpeningId;

    @Schema(description = "테넌트 ID", example = "1")
    private Long tenantId;

    @Schema(description = "기초재고 번호", example = "SB-20261205-0001")
    private String openingNo;

    @Schema(description = "기준일(수불일자)", example = "2026-12-05")
    private LocalDate openingDt;

    @Schema(description = "사용 여부 (N이면 취소)", example = "Y")
    private String useAt;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "등록자 로그인 코드")
    private String createdBy;

    @HistoryIgnore
    @Schema(description = "등록자 이름")
    private String createdByName;

    @HistoryIgnore
    @Schema(description = "등록자 프로필 이미지")
    private String createdByProfileImage;

    @Schema(description = "등록일시", example = "2026-12-05 11:30")
    private String createdAt;

    @Schema(description = "수정자 로그인 코드")
    private String updatedBy;

    @HistoryIgnore
    @Schema(description = "수정자 이름")
    private String updatedByName;

    @Schema(description = "수정일시")
    private String updatedAt;

    @Schema(description = "기초재고 상세 목록")
    private List<StockOpeningDetailVO> details;
}
