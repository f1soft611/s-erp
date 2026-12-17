package egovframework.let.sales.calendar.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

/** 요약 카드. 현재 검색 조건(필터 적용 후)의 출하계획 기준이며, 지연은 예정의 부분집합이다(전체 = 예정 + 완료). */
@Getter
@Setter
public class SalesCalendarSummaryVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private int totalPlans;
    private int scheduledPlans;
    private int completedPlans;
    private int latePlans;
    private int lateOrderLines;
}
