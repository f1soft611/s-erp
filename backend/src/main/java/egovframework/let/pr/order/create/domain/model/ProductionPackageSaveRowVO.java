package egovframework.let.pr.order.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 포장계획 신규 행 저장 요청 모델(수주 참조 또는 직접 선택).
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
@Schema(description = "포장계획 신규 행 저장 요청 모델")
@Getter
@Setter
public class ProductionPackageSaveRowVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "출처: SALES_ORDER(수주참조) / DIRECT(직접선택)", example = "SALES_ORDER")
    private String sourceType;

    @Schema(description = "완제품(품규) 품목 ID", example = "135")
    private Long materialId;

    @Schema(description = "수주참조일 때 수주 헤더 ID")
    private Long salesOrderId;

    @Schema(description = "수주참조일 때 수주 상세 ID")
    private Long salesOrderDetailId;

    @Schema(description = "생산일자", example = "2026-12-11")
    private LocalDate productionDt;

    @Schema(description = "생산량(EA)", example = "4000")
    private BigDecimal qtyEa;

    @Schema(description = "납기일", example = "2026-12-11")
    private LocalDate deliveryDt;

    @Schema(description = "비고")
    private String remark;
}
