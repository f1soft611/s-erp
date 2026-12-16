package egovframework.let.sales.shipment.delivery.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import egovframework.let.system.history.change.service.HistoryIgnore;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SalesDeliveryVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long salesDeliveryId;
    private String deliveryNo;
    private LocalDate deliveryDt;
    private String deliveryType;
    private Long customerId;
    private String customerCode;
    private String customerName;
    private Long salesOrderId;
    private String orderNo;
    private String deliveryPlace;
    private String deliveryMethod;
    private String remark;
    private BigDecimal totalAmt;
    private String createdBy;
    private String createdByName;
    @HistoryIgnore
    private String createdByProfileImage;
    private String createdAt;
    private Boolean writer;
    private List<SalesDeliveryDetailVO> details;
    /** 표시 전용: 출하 삭제 시 함께 삭제될 자동 발행 거래명세서 번호. */
    @HistoryIgnore
    private List<String> autoStatementNos;
    /** 표시 전용: 삭제를 막는 거래명세서(수동 발행 등)가 남아 있는지. */
    @HistoryIgnore
    private Boolean statementBlocksDelete;
}
