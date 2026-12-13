package egovframework.let.stock.ledger.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import lombok.Getter;
import lombok.Setter;

/**
 * 재고 수불 1건 기록 요청. 부호는 입출 유형(ioType)으로 서비스가 정한다.
 * @author S-ERP
 * @since 2026.12.04
 * @version 1.0
 */
@Getter
@Setter
public class StockPostRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long tenantId;
    /** 수불일자(월 귀속 기준) */
    private LocalDate postingDt;
    /** 입출 유형(OPENING, PURCHASE_RECEIPT, PURCHASE_OUTBOUND, TRANSFER_IN/OUT, ADJUST_IN/OUT, RETURN_OUT, SALES_DELIVERY) */
    private String ioType;
    /** 수량(양수) */
    private BigDecimal qty;
    private Long warehouseId;
    /** Location 코드. WMS 미사용 또는 미입력이면 null/빈 문자열 */
    private String locationCode;
    private Long materialId;
    private Long lotId;
    private String sourceType;
    private Long sourceId;
    private Long sourceDetailId;
    private String sourceNo;
    private String remark;
    /** 등록자 로그인 ID */
    private String actorId;
}
