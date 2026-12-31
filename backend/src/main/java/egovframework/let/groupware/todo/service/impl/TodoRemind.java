package egovframework.let.groupware.todo.service.impl;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

/** 알림 시각 계산. 저장하는 값은 한국 시간이다. */
public final class TodoRemind {
    private static final DateTimeFormatter FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    private TodoRemind() {
    }

    public static String now() {
        return FORMAT.format(LocalDateTime.now(ZoneId.of("Asia/Seoul")));
    }

    /** 앞으로 올 시각이면 돌려주고, 이미 지났으면 알리지 않으므로 null. */
    static String upcoming(String dueDate, String type, String time) {
        if (dueDate == null || type == null) {
            return null;
        }
        LocalDate day = LocalDate.parse(dueDate).minusDays("DAY_BEFORE".equals(type) ? 1 : 0);
        String at = day + " " + time;
        return at.compareTo(now()) > 0 ? at : null;
    }
}
