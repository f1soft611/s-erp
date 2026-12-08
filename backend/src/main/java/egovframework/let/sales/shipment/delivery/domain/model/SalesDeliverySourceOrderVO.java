package egovframework.let.sales.shipment.delivery.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import egovframework.let.system.history.change.service.HistoryIgnore;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SalesDeliverySourceOrderVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long salesOrderId;
    private Long salesOrderDetailId;
    private Long salesDeliveryPlanDetailId;
    private String orderNo;
    private LocalDate orderDt;
    private Long customerId;
    private String customerCode;
    private String customerName;
    private String planNo;
    private String deliveryPlace;
    private String deliveryMethod;
    private Integer lineNo;
    private LocalDate planDt;
    private Long materialId;
    private String materialCode;
    private String materialName;
    private String unit;
    private BigDecimal orderQty;
    private BigDecimal shippedQty;
    private BigDecimal plannedQty;
    private BigDecimal deliveredQty;
    private BigDecimal remainingQty;
    private BigDecimal unitPrice;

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
