package egovframework.let.materials.outbound.request.domain.model;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 자재출고의뢰 등록/수정 요청을 전달하는 VO 클래스.
 * 요청자와 요청부서는 로그인 사용자 기준으로 서버에서 설정하므로 받지 않는다.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
@Schema(description = "자재출고의뢰 저장 요청 모델")
@Getter
@Setter
public class PurchaseOutboundRequestSaveRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "의뢰일", example = "2026-11-24")
    private LocalDate requestDt;

    @Schema(description = "비고", example = "생산 라인 불출")
    private String remark;

    @Schema(description = "자재출고의뢰 상세 목록")
    private List<PurchaseOutboundRequestDetailSaveRequestVO> details;
}
