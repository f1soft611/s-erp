package egovframework.let.groupware.todo.domain.model;

import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class TodoVO {
    private Long todoId;
    private Long parentTodoId;
    private Long listId;
    private String title;
    private String description;
    private String dueDate;
    private int priority;
    private int sortNo;
    private String doneAt;
    private boolean showSchedule;
    private String repeatType;
    /** 매월 반복의 기준일. */
    private Integer repeatDay;
    private String remindType;
    private String remindTime;
    /** 다음에 알릴 시각(yyyy-MM-dd HH:mm). 알릴 것이 없으면 null. */
    private String remindAt;
    private List<Long> labelIds = new ArrayList<>();
}
