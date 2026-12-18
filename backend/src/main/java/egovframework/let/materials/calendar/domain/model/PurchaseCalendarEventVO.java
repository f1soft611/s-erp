package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

/**
 * 일정 1건 = 발주상세 1행. SQL은 원값과 건수만 채우고, 4개 상태 문자열·remainQty·late는
 * 서비스가 PurchaseCalendarStatusRules로 채운다.
 */
@Getter
@Setter
public class PurchaseCalendarEventVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long purchaseOrderId;
    private Long purchaseOrderDetailId;
    private String orderNo;
    private String orderDt;
    private String eventDate;
    private Long supplierId;
    private String supplierName;
    private String ordererName;
    private Long materialId;
    private String materialCode;
    private String materialName;
    private String materialSpec;
    private String unit;
    private BigDecimal orderQty;
    private BigDecimal onhandQty;
    private String inspectAt;
    private BigDecimal arrivedQty;
    private BigDecimal inspectPassQty;
    private BigDecimal inspectFailQty;
    private BigDecimal receivedQty;
    private int receiptCount;
    private int closedCount;
    private BigDecimal remainQty;
    private String arrivalStatus;
    private String inspectionStatus;
    private String receiptStatus;
    private String closingStatus;
    private boolean late;
    private String remark;
}
