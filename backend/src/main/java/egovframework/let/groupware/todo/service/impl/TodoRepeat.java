package egovframework.let.groupware.todo.service.impl;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;

/** 반복 할 일의 다음 기한. */
public final class TodoRepeat {
    private TodoRepeat() {
    }

    /**
     * 기한과 오늘보다 뒤에 있는 첫 회차. day는 매월 반복의 기준일이며,
     * 그 날이 없는 달은 말일을 쓰고 다음 달에는 다시 기준일로 돌아간다.
     */
    public static LocalDate next(String type, LocalDate due, Integer day, LocalDate today) {
        LocalDate after = due.isAfter(today) ? due : today;
        LocalDate next = due;
        for (int step = 1; !next.isAfter(after); step++) {
            if ("DAILY".equals(type)) {
                next = due.plusDays(step);
            } else if ("WEEKLY".equals(type)) {
                next = due.plusWeeks(step);
            } else if ("WEEKDAY".equals(type)) {
                next = next.plusDays(next.getDayOfWeek() == DayOfWeek.FRIDAY ? 3
                        : next.getDayOfWeek() == DayOfWeek.SATURDAY ? 2 : 1);
            } else {
                YearMonth month = YearMonth.from(due).plusMonths(step);
                next = month.atDay(Math.min(day == null ? due.getDayOfMonth() : day, month.lengthOfMonth()));
            }
        }
        return next;
    }
}
