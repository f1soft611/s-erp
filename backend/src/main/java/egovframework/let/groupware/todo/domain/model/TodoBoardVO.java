package egovframework.let.groupware.todo.domain.model;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class TodoBoardVO {
    private final List<TodoVO> todos;
    private final List<TodoListVO> lists;
    private final List<TodoLabelVO> labels;
}
