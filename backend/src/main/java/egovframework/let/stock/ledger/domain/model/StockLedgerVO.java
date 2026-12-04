package egovframework.let.stock.ledger.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import lombok.Getter;
import lombok.Setter;

/**
 * 재고 수불 이력(tb_stock_ledger) 한 행.
 * @author S-ERP
 * @since 2026.12.04
 * @version 1.0
 */
@Getter
@Setter
public class StockLedgerVO implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long stockLedgerId;
    private Long tenantId;
    private LocalDate postingDt;
    private String ioType;
    private Integer ioSign;
    private BigDecimal ioQty;
    private Long warehouseId;
    private String locationCode;
    private Long materialId;
    private Long lotId;
    private String sourceType;
    private Long sourceId;
    private Long sourceDetailId;
    private String sourceNo;
    private Long reverseLedgerId;
    private String remark;
    private String createdBy;
}
