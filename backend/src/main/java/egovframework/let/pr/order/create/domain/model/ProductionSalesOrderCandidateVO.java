package egovframework.let.pr.order.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 포장계획 "수주 참조" 후보(수주 상세 라인, 생산지시 잔량 포함) 조회 결과 모델.
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
@Schema(description = "포장계획 수주 참조 후보(수주 상세 라인) 조회 결과 모델")
@Getter
@Setter
public class ProductionSalesOrderCandidateVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "수주 헤더 ID")
    private Long salesOrderId;

    @Schema(description = "수주번호", example = "SO-20261210-0001")
    private String orderNo;

    @Schema(description = "수주일자", example = "2026-12-01")
    private LocalDate orderDt;

    @Schema(description = "수주 상세(라인) ID")
    private Long salesOrderDetailId;

    @Schema(description = "거래처 ID")
    private Long customerId;

    @Schema(description = "거래처명")
    private String customerName;

    @Schema(description = "완제품(품규) 품목 ID")
    private Long materialId;

    @Schema(description = "품목코드")
    private String materialCode;

    @Schema(description = "품목명")
    private String materialName;

    @Schema(description = "규격")
    private String materialSpec;

    @Schema(description = "단위")
    private String unit;

    @Schema(description = "품군(반제품) 품목 ID")
    private Long groupMaterialId;

    @Schema(description = "품군 품목명")
    private String groupMaterialName;

    @Schema(description = "수주수량", example = "5000")
    private BigDecimal orderQty;

    @Schema(description = "이미 생산지시된 수량(유효 포장계획 합)", example = "1000")
    private BigDecimal producedQty;

    @Schema(description = "생산지시 잔량 = 수주수량 - 기생산지시수량", example = "4000")
    private BigDecimal remainQty;

    @Schema(description = "수주 상세 납기일")
    private LocalDate deliveryDt;

    @Schema(description = "수주구분(공통코드 SALES_ORDER_TYPE 항목 코드)", example = "NORMAL")
    private String orderType;

    @Schema(description = "수주구분명")
    private String orderTypeName;
}
