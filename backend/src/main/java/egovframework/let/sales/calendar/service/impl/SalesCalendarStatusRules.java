package egovframework.let.sales.calendar.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 영업 종합캘린더 상태 판정 규칙. 달력·타임라인·요약 카드가 같은 결과를 보도록 판정은 이 클래스 한 곳에서만 한다.
 * 모든 메서드는 부작용이 없고, 기준일(today)은 호출자가 넘긴다.
 */
final class SalesCalendarStatusRules {
    static final String PLANNED = "PLANNED";
    static final String PARTIAL = "PARTIAL";
    static final String DONE = "DONE";
    static final String NONE = "NONE";
    static final String ALL = "ALL";

    private SalesCalendarStatusRules() {
    }

    /** 출하 상태: 합계 0 = 계획, 0 &lt; 합계 &lt; 계획수량 = 부분출하, 합계 ≥ 계획수량 = 출하완료(초과 포함). 계획수량 0 이하는 계획. */
    static String shipmentStatus(BigDecimal planned, BigDecimal shipped) {
        BigDecimal plan = nz(planned);
        BigDecimal done = nz(shipped);
        if (plan.signum() <= 0 || done.signum() <= 0) {
            return PLANNED;
        }
        return done.compareTo(plan) >= 0 ? DONE : PARTIAL;
    }

    /** 잔량은 음수가 될 수 없다(초과 출하는 0). */
    static BigDecimal remaining(BigDecimal planned, BigDecimal shipped) {
        BigDecimal left = nz(planned).subtract(nz(shipped));
        return left.signum() < 0 ? BigDecimal.ZERO : left;
    }

    /** 지연: 예정일이 오늘보다 앞서고 출하완료가 아니면 지연(부분출하 포함). 오늘 예정은 지연이 아니다. */
    static boolean isLate(LocalDate eventDate, LocalDate today, String shipmentStatus) {
        return eventDate != null && eventDate.isBefore(today) && !DONE.equals(shipmentStatus);
    }

    /** 납품 행 중 조건을 만족하는 행의 비율 판정. 납품 0건이면 항상 NONE(0으로 나누지 않는다). */
    static String triState(int total, int hit) {
        if (total <= 0 || hit <= 0) {
            return NONE;
        }
        return hit >= total ? ALL : PARTIAL;
    }

    /** 수주납기 지연: 납기가 지났고 출하누계가 수주수량에 못 미치며 완료·취소 라인이 아닐 때. */
    static boolean isOrderLineLate(LocalDate dueDate, LocalDate today, BigDecimal orderQty,
            BigDecimal shippedQty, boolean closedOrCancelled) {
        return !closedOrCancelled && dueDate != null && dueDate.isBefore(today)
                && nz(shippedQty).compareTo(nz(orderQty)) < 0;
    }

    private static BigDecimal nz(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
