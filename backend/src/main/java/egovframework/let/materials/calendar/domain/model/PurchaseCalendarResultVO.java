package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "구매 종합캘린더 조회 결과 모델")
@Getter
@Setter
public class PurchaseCalendarResultVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "일정 목록")
    private List<PurchaseCalendarEventVO> events;

    @Schema(description = "요약 통계")
    private PurchaseCalendarSummaryVO summary;
}
