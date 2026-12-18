package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "구매 종합캘린더 요약 통계 모델")
@Getter
@Setter
public class PurchaseCalendarSummaryVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "전체 발주 건수")
    private int totalOrders;

    @Schema(description = "입고완료 건수")
    private int receivedCount;

    @Schema(description = "검사대기 건수")
    private int inspectWaitingCount;

    @Schema(description = "지연 건수")
    private int lateCount;

    @Schema(description = "마감대기 건수")
    private int closingWaitingCount;
}
