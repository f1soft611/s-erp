package egovframework.let.sales.order.status.service.impl;

import java.math.BigDecimal;
import java.util.Collection;

import egovframework.let.sales.order.status.domain.model.SalesLineStatus;

/**
 * 수주 라인 상태 판정 규칙(순수 함수).
 * 규칙을 바꾸면 보정 SQL(20261204_003)도 함께 수정한다.
 */
public final class SalesLineStatusRule {
    private SalesLineStatusRule() {
    }

    public static String resolve(BigDecimal orderQty, BigDecimal shippedQty, boolean hasActivePlan,
            BigDecimal statementedQty, BigDecimal closedQty) {
        BigDecimal order = zeroIfNull(orderQty);
        BigDecimal shipped = zeroIfNull(shippedQty);
        if (shipped.signum() <= 0) {
            return hasActivePlan ? SalesLineStatus.PLANNED : SalesLineStatus.WAITING;
        }
        if (shipped.compareTo(order) < 0) {
            return SalesLineStatus.PARTIAL;
        }
        if (zeroIfNull(closedQty).compareTo(shipped) >= 0) {
            return SalesLineStatus.CLOSED;
        }
        if (zeroIfNull(statementedQty).compareTo(shipped) >= 0) {
            return SalesLineStatus.STATEMENT_ISSUED;
        }
        return SalesLineStatus.SHIPPED;
    }

    /** 라인이 없으면 null(헤더 변경 없음). */
    public static String deriveHeader(Collection<String> lineStatuses) {
        if (lineStatuses == null || lineStatuses.isEmpty()) {
            return null;
        }
        for (String status : lineStatuses) {
            if (!SalesLineStatus.SHIPPED.equals(status) && !SalesLineStatus.STATEMENT_ISSUED.equals(status)
                    && !SalesLineStatus.CLOSED.equals(status)) {
                return SalesLineStatus.HEADER_REGISTERED;
            }
        }
        return SalesLineStatus.HEADER_SHIPPED;
    }

    private static BigDecimal zeroIfNull(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
