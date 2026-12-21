package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "발주상세 행의 전체 상세 정보 모델")
@Getter
@Setter
public class PurchaseCalendarOrderLineDetailVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "발주 이벤트 정보")
    private PurchaseCalendarEventVO event;

    @Schema(description = "발주 작성자 정보")
    private PurchaseCalendarAuthorVO author;

    @Schema(description = "연계된 입고 목록")
    private List<PurchaseCalendarLinkedArrivalVO> linkedArrivals;

    @Schema(description = "연계된 검사 목록")
    private List<PurchaseCalendarLinkedInspectionVO> linkedInspections;

    @Schema(description = "연계된 수입(입고) 목록")
    private List<PurchaseCalendarLinkedReceiptVO> linkedReceipts;
}
