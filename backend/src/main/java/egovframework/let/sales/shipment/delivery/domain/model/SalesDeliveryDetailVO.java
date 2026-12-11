package egovframework.let.sales.shipment.delivery.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import egovframework.let.system.history.change.service.HistoryIgnore;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SalesDeliveryDetailVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long salesDeliveryDetailId;
    private Integer lineNo;
    private Long materialId;
    private String materialCode;
    private String materialName;
    private String materialSpec;
    private String unit;
    private Long salesOrderId;
    private String orderNo;
    private Long salesOrderDetailId;
    private Long salesDeliveryPlanDetailId;
    private BigDecimal deliveryQty;
    private BigDecimal unitPrice;
    private BigDecimal supplyAmt;
    private BigDecimal vatAmt;
    private BigDecimal totalAmt;
    /** 출하완료 / 명세서발행 / 매출마감 (공통코드 SALES_LINE_STATUS 값). */
    private String detailStatus;
    private Long warehouseId;
    private String warehouseName;
    private String stockStatus;
    private LocalDateTime stockProcessedAt;
    private String stockProcessedBy;
    /** 재고 처리자 표시 이름(조회 전용, 사용자 정보 조인). */
    @HistoryIgnore
    private String stockProcessedByName;
    private List<SalesDeliveryLotVO> lots;

    /** 원천 수주 부가세구분(TAXABLE, ZERO_RATED, EXEMPT). 화면 표시 전용이며 값이 없으면 과세로 본다. */
    @HistoryIgnore
    private String taxType;
    /** 원천 수주 부가세 포함 여부(Y, N). 화면 표시 전용이며 값이 없으면 N으로 본다. */
    @HistoryIgnore
    private String vatIncludedAt;

    public String getTaxType() {
        return taxType == null || taxType.isEmpty() ? "TAXABLE" : taxType;
    }

    public String getVatIncludedAt() {
        return vatIncludedAt == null || vatIncludedAt.isEmpty() ? "N" : vatIncludedAt;
    }
}
