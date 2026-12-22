package egovframework.let.materials.outbound.request.domain.model;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.List;

import egovframework.let.system.history.change.service.HistoryIgnore;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 자재출고의뢰 헤더와 상세 응답을 전달하는 VO 클래스.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
@Schema(description = "자재출고의뢰 정보 응답 모델")
@Getter
@Setter
public class PurchaseOutboundRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "자재출고의뢰 ID", example = "300")
    private Long purchaseOutboundRequestId;

    @Schema(description = "테넌트 ID", example = "1")
    private Long tenantId;

    @Schema(description = "자재출고의뢰번호", example = "MQ-20261124-0001")
    private String requestNo;

    @Schema(description = "의뢰일", example = "2026-11-24")
    private LocalDate requestDt;

    @Schema(description = "요청자 사용자 ID", example = "7")
    private Long requesterId;

    @Schema(description = "요청자 이름", example = "홍길동")
    private String requesterName;

    @Schema(description = "요청부서 ID", example = "3")
    private Long requestDeptId;

    @Schema(description = "요청부서 이름", example = "생산지원팀")
    private String requestDeptName;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "등록자 로그인 코드", example = "user01")
    private String createdBy;

    @Schema(description = "등록자 이름", example = "홍길동")
    private String createdByName;

    @Schema(description = "등록자 프로필 이미지 URL")
    private String createdByProfileImage;

    @Schema(description = "등록일시", example = "2026-11-24 08:38")
    private String createdAt;

    @Schema(description = "수정자 로그인 코드", example = "user01")
    private String updatedBy;

    @Schema(description = "수정자 이름", example = "홍길동")
    @HistoryIgnore
    private String updatedByName;

    @Schema(description = "수정일시", example = "2026-11-24 09:10")
    private String updatedAt;

    @Schema(description = "자재출고의뢰 상세 목록")
    private List<PurchaseOutboundRequestDetailVO> details;
}
