package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "발주상세에 연계된 수입(입고) 정보 모델")
@Getter
@Setter
public class PurchaseCalendarLinkedReceiptVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "수입 ID")
    private Long purchaseReceiptId;

    @Schema(description = "수입상세 ID")
    private Long purchaseReceiptDetailId;

    @Schema(description = "수입번호")
    private String receiptNo;

    @Schema(description = "수입일자(YYYY-MM-DD)")
    private String receiptDt;

    @Schema(description = "수입 수량")
    private BigDecimal receiptQty;

    @Schema(description = "마감월(YYYY-MM). 미마감이면 null")
    private String closingMonth;
}
