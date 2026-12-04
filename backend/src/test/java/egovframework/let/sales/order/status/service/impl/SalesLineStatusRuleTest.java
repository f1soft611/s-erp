package egovframework.let.sales.order.status.service.impl;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.Collections;

import org.junit.jupiter.api.Test;

class SalesLineStatusRuleTest {
    private static BigDecimal n(String value) {
        return value == null ? null : new BigDecimal(value);
    }

    private static String resolve(String order, String shipped, boolean plan, String statemented, String closed) {
        return SalesLineStatusRule.resolve(n(order), n(shipped), plan, n(statemented), n(closed));
    }

    @Test
    void waitingWhenNothingHappened() {
        assertThat(resolve("10", "0", false, "0", "0")).isEqualTo("대기");
    }

    @Test
    void plannedWhenOnlyPlanExists() {
        assertThat(resolve("10", "0", true, "0", "0")).isEqualTo("출하계획");
    }

    @Test
    void partialShipmentRegardlessOfPlan() {
        assertThat(resolve("10", "3", true, "0", "0")).isEqualTo("부분출하");
        assertThat(resolve("10", "3", false, "0", "0")).isEqualTo("부분출하");
    }

    @Test
    void partialStaysPartialEvenWhenShippedPartIsStatementedOrClosed() {
        assertThat(resolve("10", "3", true, "3", "3")).isEqualTo("부분출하");
    }

    @Test
    void shippedWhenFullyShippedWithoutStatement() {
        assertThat(resolve("10", "10", true, "0", "0")).isEqualTo("출하완료");
    }

    @Test
    void statementIssuedWhenStatementCoversAllShipped() {
        assertThat(resolve("10", "10", true, "10", "0")).isEqualTo("명세서발행");
    }

    @Test
    void shippedWhenStatementCoversOnlyPartOfShipped() {
        assertThat(resolve("10", "10", true, "4", "0")).isEqualTo("출하완료");
    }

    @Test
    void closedWhenClosedCoversAllShippedAndBeatsStatement() {
        assertThat(resolve("10", "10", true, "10", "10")).isEqualTo("매출마감");
    }

    @Test
    void statementIssuedWhenOnlyPartIsClosed() {
        assertThat(resolve("10", "10", true, "10", "6")).isEqualTo("명세서발행");
    }

    @Test
    void overShipmentIsJudgedAgainstShippedQuantity() {
        assertThat(resolve("10", "12", true, "0", "0")).isEqualTo("출하완료");
        assertThat(resolve("10", "12", true, "12", "12")).isEqualTo("매출마감");
        assertThat(resolve("10", "12", true, "10", "0")).isEqualTo("출하완료");
    }

    @Test
    void nullQuantitiesCountAsZero() {
        assertThat(resolve("10", null, false, null, null)).isEqualTo("대기");
        assertThat(resolve("10", null, true, null, null)).isEqualTo("출하계획");
    }

    @Test
    void scaleDoesNotMatter() {
        assertThat(resolve("10.000000", "10", true, "10.0", "0")).isEqualTo("명세서발행");
    }

    @Test
    void headerIsShippedOnlyWhenEveryLineIsAtLeastShipped() {
        assertThat(SalesLineStatusRule.deriveHeader(Arrays.asList("출하완료", "명세서발행", "매출마감")))
                .isEqualTo("출하완료");
        assertThat(SalesLineStatusRule.deriveHeader(Arrays.asList("출하완료", "부분출하"))).isEqualTo("수주등록");
        assertThat(SalesLineStatusRule.deriveHeader(Arrays.asList("대기"))).isEqualTo("수주등록");
    }

    @Test
    void headerIsNullWithoutLines() {
        assertThat(SalesLineStatusRule.deriveHeader(Collections.<String>emptyList())).isNull();
        assertThat(SalesLineStatusRule.deriveHeader(null)).isNull();
    }
}
