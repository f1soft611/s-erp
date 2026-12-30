package egovframework.let.groupware.todo.domain.model;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class TodoPageVO {
    private final List<TodoVO> items;
    private final int total;
}
