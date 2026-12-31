package egovframework.let.groupware.todo.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 알림 시각이 된 할 일. */
@Getter
@Setter
public class TodoReminderVO {
    private Long tenantId;
    private Long userId;
    private Long todoId;
    private String title;
    /** yyyy-MM-dd HH:mm, 한국 시간. */
    private String remindAt;
}
