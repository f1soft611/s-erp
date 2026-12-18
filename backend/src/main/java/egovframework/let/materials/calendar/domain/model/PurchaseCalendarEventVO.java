package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 일정 1건 = 발주상세 1행. SQL은 원값과 건수만 채우고, 4개 상태 문자열·remainQty·late는
 * 서비스가 PurchaseCalendarStatusRules로 채운다.
 */
@Schema(description = "구매 종합캘린더 일정(발주상세) 모델")
@Getter
@Setter
public class PurchaseCalendarEventVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "발주 ID")
    private Long purchaseOrderId;

    @Schema(description = "발주상세 ID")
    private Long purchaseOrderDetailId;

    @Schema(description = "발주번호")
    private String orderNo;

    @Schema(description = "발주일자(YYYY-MM-DD)")
    private String orderDt;

    @Schema(description = "일정 날짜(납기일, YYYY-MM-DD)")
    private String eventDate;

    @Schema(description = "구매처(공급업체) ID")
    private Long supplierId;

    @Schema(description = "구매처(공급업체) 명")
    private String supplierName;

    @Schema(description = "발주 담당자명")
    private String ordererName;

    @Schema(description = "품목 ID")
    private Long materialId;

    @Schema(description = "품목 코드")
    private String materialCode;

    @Schema(description = "품목명")
    private String materialName;

    @Schema(description = "품목 규격")
    private String materialSpec;

    @Schema(description = "단위")
    private String unit;

    @Schema(description = "발주 수량")
    private BigDecimal orderQty;

    @Schema(description = "현재 재고 수량")
    private BigDecimal onhandQty;

    @Schema(description = "검사 필요 여부(Y/N)")
    private String inspectAt;

    @Schema(description = "가입고 수량")
    private BigDecimal arrivedQty;

    @Schema(description = "검사 합격 수량")
    private BigDecimal inspectPassQty;

    @Schema(description = "검사 부적격 수량")
    private BigDecimal inspectFailQty;

    @Schema(description = "수입(입고) 수량")
    private BigDecimal receivedQty;

    @Schema(description = "입고 건수")
    private int receiptCount;

    @Schema(description = "마감된 입고 건수")
    private int closedCount;

    @Schema(description = "남은 발주 수량")
    private BigDecimal remainQty;

    @Schema(description = "가입고 진행 상태(NONE/PARTIAL/DONE 중 하나). NONE 미가입고, PARTIAL 일부 가입고, DONE 가입고완료")
    private String arrivalStatus;

    @Schema(description = "검사 진행 상태(NONE/PARTIAL/DONE 중 하나). NONE 미검사, PARTIAL 일부 합격, DONE 검사완료(무검사 라인은 가입고 상태를 그대로 따름)")
    private String inspectionStatus;

    @Schema(description = "입고 진행 상태(NONE/PARTIAL/DONE 중 하나). NONE 미입고, PARTIAL 일부 입고, DONE 입고완료")
    private String receiptStatus;

    @Schema(description = "매입마감 진행 상태(NONE/PARTIAL/DONE 중 하나). NONE 마감 전, PARTIAL 일부 마감, DONE 전체 마감완료")
    private String closingStatus;

    @Schema(description = "지연 여부")
    private boolean late;

    @Schema(description = "비고")
    private String remark;
}
