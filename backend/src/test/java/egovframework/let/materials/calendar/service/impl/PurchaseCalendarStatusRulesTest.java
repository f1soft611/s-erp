package egovframework.let.materials.calendar.service.impl;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;

class PurchaseCalendarStatusRulesTest {

    @Test
    void arrivalStatus_순수_none_partial_done_경계값() {
        assertThat(PurchaseCalendarStatusRules.arrivalStatus(new BigDecimal("100"), BigDecimal.ZERO))
                .isEqualTo(PurchaseCalendarStatusRules.NONE);
        assertThat(PurchaseCalendarStatusRules.arrivalStatus(new BigDecimal("100"), new BigDecimal("40")))
                .isEqualTo(PurchaseCalendarStatusRules.PARTIAL);
        assertThat(PurchaseCalendarStatusRules.arrivalStatus(new BigDecimal("100"), new BigDecimal("100")))
                .isEqualTo(PurchaseCalendarStatusRules.DONE);
        // 초과 가입고도 완료로 본다.
        assertThat(PurchaseCalendarStatusRules.arrivalStatus(new BigDecimal("100"), new BigDecimal("120")))
                .isEqualTo(PurchaseCalendarStatusRules.DONE);
        // null은 0으로 본다.
        assertThat(PurchaseCalendarStatusRules.arrivalStatus(new BigDecimal("100"), null))
                .isEqualTo(PurchaseCalendarStatusRules.NONE);
    }

    @Test
    void inspectionStatus_무검사_라인은_가입고_상태를_그대로_따른다() {
        assertThat(PurchaseCalendarStatusRules.inspectionStatus(false, PurchaseCalendarStatusRules.NONE, BigDecimal.ZERO, BigDecimal.ZERO))
                .isEqualTo(PurchaseCalendarStatusRules.NONE);
        assertThat(PurchaseCalendarStatusRules.inspectionStatus(false, PurchaseCalendarStatusRules.PARTIAL, new BigDecimal("40"), BigDecimal.ZERO))
                .isEqualTo(PurchaseCalendarStatusRules.PARTIAL);
        assertThat(PurchaseCalendarStatusRules.inspectionStatus(false, PurchaseCalendarStatusRules.DONE, new BigDecimal("100"), BigDecimal.ZERO))
                .isEqualTo(PurchaseCalendarStatusRules.DONE);
    }

    @Test
    void inspectionStatus_검사필요_라인은_합격수량_기준() {
        assertThat(PurchaseCalendarStatusRules.inspectionStatus(true, PurchaseCalendarStatusRules.DONE, new BigDecimal("100"), BigDecimal.ZERO))
                .isEqualTo(PurchaseCalendarStatusRules.NONE);
        assertThat(PurchaseCalendarStatusRules.inspectionStatus(true, PurchaseCalendarStatusRules.DONE, new BigDecimal("100"), new BigDecimal("60")))
                .isEqualTo(PurchaseCalendarStatusRules.PARTIAL);
        assertThat(PurchaseCalendarStatusRules.inspectionStatus(true, PurchaseCalendarStatusRules.DONE, new BigDecimal("100"), new BigDecimal("100")))
                .isEqualTo(PurchaseCalendarStatusRules.DONE);
    }

    @Test
    void receiptStatus_closingStatus_remaining_isLate() {
        assertThat(PurchaseCalendarStatusRules.receiptStatus(new BigDecimal("100"), new BigDecimal("100")))
                .isEqualTo(PurchaseCalendarStatusRules.DONE);
        assertThat(PurchaseCalendarStatusRules.closingStatus(0, 0)).isEqualTo(PurchaseCalendarStatusRules.NONE);
        assertThat(PurchaseCalendarStatusRules.closingStatus(2, 1)).isEqualTo(PurchaseCalendarStatusRules.PARTIAL);
        assertThat(PurchaseCalendarStatusRules.closingStatus(2, 2)).isEqualTo(PurchaseCalendarStatusRules.DONE);
        assertThat(PurchaseCalendarStatusRules.remaining(new BigDecimal("100"), new BigDecimal("120")))
                .isEqualByComparingTo(BigDecimal.ZERO);

        LocalDate today = LocalDate.of(2026, 12, 18);
        assertThat(PurchaseCalendarStatusRules.isLate(LocalDate.of(2026, 12, 17), today, PurchaseCalendarStatusRules.PARTIAL)).isTrue();
        assertThat(PurchaseCalendarStatusRules.isLate(LocalDate.of(2026, 12, 18), today, PurchaseCalendarStatusRules.PARTIAL)).isFalse();
        assertThat(PurchaseCalendarStatusRules.isLate(LocalDate.of(2026, 12, 17), today, PurchaseCalendarStatusRules.DONE)).isFalse();
        assertThat(PurchaseCalendarStatusRules.isLate(null, today, PurchaseCalendarStatusRules.NONE)).isFalse();
    }
}
