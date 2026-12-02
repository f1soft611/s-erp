package egovframework.let.materials.outbound.create.domain.model;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.List;

import egovframework.let.system.history.change.service.HistoryIgnore;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 자재출고 헤더와 상세 응답 모델
 *
 * @author S-ERP
 * @since 2026.11.25
 * @version 1.0
 */
@Schema(description = "자재출고 헤더와 상세 응답 모델")
@Getter
@Setter
public class PurchaseOutboundVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "자재출고 ID", example = "200")
    private Long purchaseOutboundId;

    @Schema(description = "테넌트 ID", example = "1")
    private Long tenantId;

    @Schema(description = "자재출고번호", example = "MO-20261125-0001")
    private String outboundNo;

    @Schema(description = "출고일", example = "2026-11-25")
    private LocalDate outboundDt;

    @Schema(description = "출고담당자 사용자 ID", example = "7")
    private Long outbounderId;

    @Schema(description = "출고담당자 이름")
    private String outbounderName;

    @Schema(description = "사용 여부 (N이면 취소)", example = "Y")
    private String useAt;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "등록자 로그인 코드")
    private String createdBy;

    @Schema(description = "등록자 이름")
    private String createdByName;

    @Schema(description = "등록일시", example = "2026-11-25 08:38")
    private String createdAt;

    @Schema(description = "수정자 로그인 코드")
    private String updatedBy;

    @Schema(description = "수정자 이름")
    @HistoryIgnore
    private String updatedByName;

    @Schema(description = "수정일시")
    private String updatedAt;

    @Schema(description = "자재출고 상세 목록")
    private List<PurchaseOutboundDetailVO> details;
}
