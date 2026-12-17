package egovframework.let.sales.calendar.service.impl;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;

class SalesCalendarStatusRulesTest {
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 17);

    private static BigDecimal n(String value) {
        return new BigDecimal(value);
    }

    @Test
    void shipmentStatusIsPlannedWhenNothingShipped() {
        assertThat(SalesCalendarStatusRules.shipmentStatus(n("100"), n("0"))).isEqualTo("PLANNED");
    }

    @Test
    void shipmentStatusIsPartialWhenShippedBelowPlan() {
        assertThat(SalesCalendarStatusRules.shipmentStatus(n("100"), n("60"))).isEqualTo("PARTIAL");
    }

    @Test
    void shipmentStatusIsDoneWhenShippedReachesPlan() {
        assertThat(SalesCalendarStatusRules.shipmentStatus(n("100"), n("100"))).isEqualTo("DONE");
    }

    @Test
    void shipmentStatusIsDoneWhenOverShipped() {
        assertThat(SalesCalendarStatusRules.shipmentStatus(n("100"), n("130"))).isEqualTo("DONE");
    }

    @Test
    void shipmentStatusIsPlannedWhenPlanQtyIsZeroOrLess() {
        assertThat(SalesCalendarStatusRules.shipmentStatus(n("0"), n("0"))).isEqualTo("PLANNED");
    }

    @Test
    void shipmentStatusTreatsNullQuantitiesAsZero() {
        assertThat(SalesCalendarStatusRules.shipmentStatus(n("100"), null)).isEqualTo("PLANNED");
    }

    @Test
    void remainingIsNeverNegative() {
        assertThat(SalesCalendarStatusRules.remaining(n("100"), n("130"))).isEqualByComparingTo("0");
        assertThat(SalesCalendarStatusRules.remaining(n("100"), n("60"))).isEqualByComparingTo("40");
    }

    @Test
    void planIsLateWhenPastDueAndNotDone() {
        LocalDate yesterday = TODAY.minusDays(1);
        assertThat(SalesCalendarStatusRules.isLate(yesterday, TODAY, "PLANNED")).isTrue();
        assertThat(SalesCalendarStatusRules.isLate(yesterday, TODAY, "PARTIAL")).isTrue();
        assertThat(SalesCalendarStatusRules.isLate(yesterday, TODAY, "DONE")).isFalse();
    }

    @Test
    void planDueTodayIsNotLate() {
        assertThat(SalesCalendarStatusRules.isLate(TODAY, TODAY, "PLANNED")).isFalse();
    }

    @Test
    void triStateHandlesZeroDeliveries() {
        assertThat(SalesCalendarStatusRules.triState(0, 0)).isEqualTo("NONE");
        assertThat(SalesCalendarStatusRules.triState(3, 0)).isEqualTo("NONE");
        assertThat(SalesCalendarStatusRules.triState(3, 1)).isEqualTo("PARTIAL");
        assertThat(SalesCalendarStatusRules.triState(3, 3)).isEqualTo("ALL");
    }

    @Test
    void orderLineIsLateWhenPastDueAndShortOfOrderQty() {
        LocalDate yesterday = TODAY.minusDays(1);
        assertThat(SalesCalendarStatusRules.isOrderLineLate(yesterday, TODAY, n("100"), n("60"), false)).isTrue();
        assertThat(SalesCalendarStatusRules.isOrderLineLate(yesterday, TODAY, n("100"), n("100"), false)).isFalse();
        assertThat(SalesCalendarStatusRules.isOrderLineLate(yesterday, TODAY, n("100"), n("60"), true)).isFalse();
        assertThat(SalesCalendarStatusRules.isOrderLineLate(TODAY, TODAY, n("100"), n("0"), false)).isFalse();
    }
}
