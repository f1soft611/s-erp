package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarLinkedReceiptVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long purchaseReceiptId;
    private Long purchaseReceiptDetailId;
    private String receiptNo;
    private String receiptDt;
    private BigDecimal receiptQty;
    /** YYYY-MM, 미마감이면 null */
    private String closingMonth;
}
