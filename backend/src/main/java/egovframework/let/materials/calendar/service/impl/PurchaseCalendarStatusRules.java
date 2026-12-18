package egovframework.let.materials.calendar.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 구매 종합캘린더 5단계(발주완료·가입고완료·검사완료·입고완료·매입마감완료) 판정 규칙.
 * 전부 부작용 없는 정적 메서드이고 기준일(today)은 호출자가 넘긴다.
 */
final class PurchaseCalendarStatusRules {
    static final String DONE = "DONE";
    static final String PARTIAL = "PARTIAL";
    static final String NONE = "NONE";

    private PurchaseCalendarStatusRules() {
    }

    /** 가입고완료: 0=none, 0~발주수량=partial, 발주수량 이상(초과 포함)=done. */
    static String arrivalStatus(BigDecimal orderQty, BigDecimal arrivedQty) {
        BigDecimal order = nz(orderQty);
        BigDecimal arrived = nz(arrivedQty);
        if (arrived.signum() <= 0) {
            return NONE;
        }
        return arrived.compareTo(order) >= 0 ? DONE : PARTIAL;
    }

    /**
     * 검사완료: 무검사(inspectRequired=false) 라인은 검사 자체가 없으므로 가입고 상태를 그대로 따른다
     * (화면에서는 done일 때만 라벨을 "완료" 대신 "무검사"로 바꿔 보여준다 — 그 표시 로직은 프론트 담당).
     * 검사 필요 라인은 가입고수량 대비 합격수량 비율로 판정한다.
     */
    static String inspectionStatus(boolean inspectRequired, String arrivalStatus, BigDecimal arrivedQty, BigDecimal passQty) {
        if (!inspectRequired) {
            return arrivalStatus;
        }
        BigDecimal arrived = nz(arrivedQty);
        BigDecimal pass = nz(passQty);
        if (pass.signum() <= 0) {
            return NONE;
        }
        return pass.compareTo(arrived) >= 0 ? DONE : PARTIAL;
    }

    /** 입고완료: 0=none, 0~발주수량=partial, 발주수량 이상=done. */
    static String receiptStatus(BigDecimal orderQty, BigDecimal receivedQty) {
        BigDecimal order = nz(orderQty);
        BigDecimal received = nz(receivedQty);
        if (received.signum() <= 0) {
            return NONE;
        }
        return received.compareTo(order) >= 0 ? DONE : PARTIAL;
    }

    /** 매입마감완료: 연결된 입고 건수 대비 마감된 건수 비율. 입고 0건이면 항상 none(0으로 나누지 않는다). */
    static String closingStatus(int receiptCount, int closedCount) {
        if (receiptCount <= 0 || closedCount <= 0) {
            return NONE;
        }
        return closedCount >= receiptCount ? DONE : PARTIAL;
    }

    /** 잔량은 음수가 될 수 없다(초과 가입고는 0). */
    static BigDecimal remaining(BigDecimal orderQty, BigDecimal arrivedQty) {
        BigDecimal left = nz(orderQty).subtract(nz(arrivedQty));
        return left.signum() < 0 ? BigDecimal.ZERO : left;
    }

    /** 지연: 납기일이 오늘보다 앞서고 입고완료가 아니면 지연(부분입고 포함). 오늘 납기는 지연이 아니다. */
    static boolean isLate(LocalDate deliveryDt, LocalDate today, String receiptStatus) {
        return deliveryDt != null && deliveryDt.isBefore(today) && !DONE.equals(receiptStatus);
    }

    private static BigDecimal nz(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
