package egovframework.let.groupware.todo;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;

import egovframework.let.groupware.todo.service.impl.TodoRepeat;

class TodoRepeatTest {
    // 2027-01-01 은 금요일이다.
    @Test
    void nextDateFollowsTheSeriesAfterTodayAndDueDate() {
        assertThat(next("DAILY", "2027-01-01", null, "2027-01-01")).isEqualTo("2027-01-02");
        assertThat(next("DAILY", "2026-12-28", null, "2027-01-01")).isEqualTo("2027-01-02");
        assertThat(next("WEEKDAY", "2027-01-01", null, "2027-01-01")).isEqualTo("2027-01-04");
        // 일찍 끝내면 기한 다음 회차, 늦게 끝내면 같은 요일의 다음 날짜
        assertThat(next("WEEKLY", "2027-01-08", null, "2027-01-01")).isEqualTo("2027-01-15");
        assertThat(next("WEEKLY", "2026-12-18", null, "2027-01-01")).isEqualTo("2027-01-08");
    }

    @Test
    void monthlyKeepsTheChosenDayAfterShortMonths() {
        assertThat(next("MONTHLY", "2027-01-31", 31, "2027-01-31")).isEqualTo("2027-02-28");
        assertThat(next("MONTHLY", "2027-02-28", 31, "2027-02-28")).isEqualTo("2027-03-31");
    }

    private String next(String type, String due, Integer day, String today) {
        return TodoRepeat.next(type, LocalDate.parse(due), day, LocalDate.parse(today)).toString();
    }
}
