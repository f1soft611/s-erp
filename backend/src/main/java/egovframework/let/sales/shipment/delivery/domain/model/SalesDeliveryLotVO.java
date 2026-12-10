package egovframework.let.sales.shipment.delivery.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

import egovframework.let.system.history.change.service.HistoryIgnore;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SalesDeliveryLotVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long salesDeliveryLotId;
    /** 상세 그룹핑용(서비스가 상세별로 나눠 담는다). 응답 표시 전용. */
    @HistoryIgnore
    private Long salesDeliveryDetailId;
    private Integer lotSeq;
    private String locationCode;
    private Long lotId;
    private String lotNo;
    private LocalDate expireDt;
    private BigDecimal deliveryQty;
}
