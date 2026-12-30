package egovframework.let.groupware.todo.domain.model;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class TodoListVO {
    private Long listId;
    private String name;
    private String color;
    private int sortNo;
}
