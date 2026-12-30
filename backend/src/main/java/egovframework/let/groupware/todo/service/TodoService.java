package egovframework.let.groupware.todo.service;

import java.util.List;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.todo.domain.model.TodoBoardVO;
import egovframework.let.groupware.todo.domain.model.TodoLabelVO;
import egovframework.let.groupware.todo.domain.model.TodoListVO;
import egovframework.let.groupware.todo.domain.model.TodoOrderVO;
import egovframework.let.groupware.todo.domain.model.TodoPageVO;
import egovframework.let.groupware.todo.domain.model.TodoSaveVO;
import egovframework.let.groupware.todo.domain.model.TodoVO;

/** 본인 전용 할 일. 남의 것은 없는 것으로 다룬다. */
public interface TodoService {
    TodoBoardVO board(LoginVO user, String today) throws Exception;

    List<TodoVO> detail(LoginVO user, long todoId) throws Exception;

    TodoPageVO completed(LoginVO user, int page, int size) throws Exception;

    /** 기한이 범위 안인 할 일(완료 포함). 일정 달력에 쓴다. */
    List<TodoVO> calendar(LoginVO user, String from, String to) throws Exception;

    List<TodoVO> search(LoginVO user, String keyword) throws Exception;

    TodoVO create(LoginVO user, TodoSaveVO input) throws Exception;

    TodoVO update(LoginVO user, long todoId, TodoSaveVO input) throws Exception;

    void setDone(LoginVO user, long todoId, boolean done) throws Exception;

    void order(LoginVO user, TodoOrderVO input) throws Exception;

    void delete(LoginVO user, long todoId) throws Exception;

    TodoListVO saveList(LoginVO user, Long listId, String name, String color) throws Exception;

    void deleteList(LoginVO user, long listId) throws Exception;

    TodoLabelVO saveLabel(LoginVO user, Long labelId, String name) throws Exception;

    void deleteLabel(LoginVO user, long labelId) throws Exception;
}
