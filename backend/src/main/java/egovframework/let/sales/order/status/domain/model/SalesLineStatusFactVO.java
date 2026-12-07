package egovframework.let.sales.order.status.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

/**
 * 수주 라인 상태 재계산 입력(라인별 출하·계획·명세서·마감 집계).
 */
@Getter
@Setter
public class SalesLineStatusFactVO implements Serializable {
    private static final long serialVersionUID = 1L;

    private Long salesOrderId;
    private Long salesOrderDetailId;
    private BigDecimal orderQty;
    private BigDecimal shippedQty;
    /** 활성 출하계획 상세 존재 여부. */
    private boolean hasActivePlan;
    /** 활성 출하 중 활성 거래명세서에 걸린 출하수량 합. */
    private BigDecimal statementedQty;
    /** 활성 출하 중 매출마감된 출하수량 합. */
    private BigDecimal closedQty;
    private String lineStatus;
    private String headerStatus;
}
