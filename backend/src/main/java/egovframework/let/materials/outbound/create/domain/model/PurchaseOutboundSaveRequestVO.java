package egovframework.let.materials.outbound.create.domain.model;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 자재출고 등록/수정 요청 모델
 *
 * @author S-ERP
 * @since 2026.11.25
 * @version 1.0
 */
@Schema(description = "자재출고 등록/수정 요청 모델")
@Getter
@Setter
public class PurchaseOutboundSaveRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "출고일", example = "2026-11-25")
    private LocalDate outboundDt;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "자재출고 상세 목록")
    private List<PurchaseOutboundDetailSaveRequestVO> details;
}
