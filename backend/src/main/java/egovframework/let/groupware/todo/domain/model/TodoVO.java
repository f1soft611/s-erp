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
    private List<Long> labelIds = new ArrayList<>();
}
