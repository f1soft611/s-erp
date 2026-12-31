package egovframework.let.groupware.todo.domain.repository;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.groupware.todo.domain.model.TodoLabelLinkVO;
import egovframework.let.groupware.todo.domain.model.TodoLabelVO;
import egovframework.let.groupware.todo.domain.model.TodoListVO;
import egovframework.let.groupware.todo.domain.model.TodoReminderVO;
import egovframework.let.groupware.todo.domain.model.TodoSaveVO;
import egovframework.let.groupware.todo.domain.model.TodoVO;

/** 모든 조회·변경은 테넌트와 소유자로 제한한다. */
@Repository("todoDAO")
public class TodoDAO extends EgovAbstractMapper {

    public List<TodoVO> selectBoard(Long tenantId, Long userId, String today) {
        return selectList("TodoDAO.selectBoard", params(tenantId, userId, "today", today));
    }

    public TodoVO selectTodo(Long tenantId, Long userId, Long todoId) {
        return selectOne("TodoDAO.selectTodo", params(tenantId, userId, "todoId", todoId));
    }

    public List<TodoVO> selectChildren(Long tenantId, Long userId, Long todoId) {
        return selectList("TodoDAO.selectChildren", params(tenantId, userId, "todoId", todoId));
    }

    public List<TodoVO> selectTodosByIds(Long tenantId, Long userId, List<Long> todoIds) {
        return selectList("TodoDAO.selectTodosByIds", params(tenantId, userId, "todoIds", todoIds));
    }

    public List<TodoVO> selectCompleted(Long tenantId, Long userId, int limit, int offset) {
        Map<String, Object> params = params(tenantId, userId, "limit", limit);
        params.put("offset", offset);
        return selectList("TodoDAO.selectCompleted", params);
    }

    public int countCompleted(Long tenantId, Long userId) {
        return selectOne("TodoDAO.countCompleted", owner(tenantId, userId));
    }

    public List<TodoVO> selectByDueRange(Long tenantId, Long userId, String from, String to) {
        Map<String, Object> params = params(tenantId, userId, "from", from);
        params.put("to", to);
        return selectList("TodoDAO.selectByDueRange", params);
    }

    public List<TodoVO> searchTodos(Long tenantId, Long userId, String pattern) {
        return selectList("TodoDAO.searchTodos", params(tenantId, userId, "pattern", pattern));
    }

    public int countOpen(Long tenantId, Long userId) {
        return selectOne("TodoDAO.countOpen", owner(tenantId, userId));
    }

    public Long insertTodo(Long tenantId, Long userId, TodoSaveVO input) {
        return selectOne("TodoDAO.insertTodo", values(tenantId, userId, input));
    }

    public int updateTodo(Long tenantId, Long userId, Long todoId, TodoSaveVO input) {
        Map<String, Object> params = values(tenantId, userId, input);
        params.put("todoId", todoId);
        return update("TodoDAO.updateTodo", params);
    }

    public void setDone(Long tenantId, Long userId, Long todoId, boolean done) {
        Map<String, Object> params = params(tenantId, userId, "todoId", todoId);
        params.put("done", done);
        update("TodoDAO.setDone", params);
    }

    /** 반복 설정이 남아 있을 때만 지운다. 지운 건수를 돌려준다. */
    public int clearRepeat(Long tenantId, Long userId, Long todoId) {
        return update("TodoDAO.clearRepeat", params(tenantId, userId, "todoId", todoId));
    }

    public void completeChildren(Long tenantId, Long userId, Long todoId) {
        update("TodoDAO.completeChildren", params(tenantId, userId, "todoId", todoId));
    }

    public void updateChildrenList(Long tenantId, Long userId, Long todoId, Long listId) {
        Map<String, Object> params = params(tenantId, userId, "todoId", todoId);
        params.put("listId", listId);
        update("TodoDAO.updateChildrenList", params);
    }

    public void updateSortNo(Long tenantId, Long userId, Long todoId, int sortNo) {
        Map<String, Object> params = params(tenantId, userId, "todoId", todoId);
        params.put("sortNo", sortNo);
        update("TodoDAO.updateSortNo", params);
    }

    public void updateDueDate(Long tenantId, Long userId, Long todoId, String dueDate, String remindAt) {
        Map<String, Object> params = params(tenantId, userId, "todoId", todoId);
        params.put("dueDate", dueDate);
        params.put("remindAt", remindAt);
        update("TodoDAO.updateDueDate", params);
    }

    /** 본인과 하위 항목의 라벨 연결을 지운다. */
    public void deleteTodoTreeLabels(Long tenantId, Long userId, Long todoId) {
        delete("TodoDAO.deleteTodoTreeLabels", params(tenantId, userId, "todoId", todoId));
    }

    public void deleteChildren(Long tenantId, Long userId, Long todoId) {
        delete("TodoDAO.deleteChildren", params(tenantId, userId, "todoId", todoId));
    }

    public void deleteTodo(Long tenantId, Long userId, Long todoId) {
        delete("TodoDAO.deleteTodo", params(tenantId, userId, "todoId", todoId));
    }

    public List<TodoLabelLinkVO> selectTodoLabels(Long tenantId, List<Long> todoIds) {
        Map<String, Object> params = tenant(tenantId);
        params.put("todoIds", todoIds);
        return selectList("TodoDAO.selectTodoLabels", params);
    }

    /** 소유를 확인한 할 일에만 호출한다. */
    public void deleteTodoLabels(Long tenantId, Long todoId) {
        Map<String, Object> params = tenant(tenantId);
        params.put("todoId", todoId);
        delete("TodoDAO.deleteTodoLabels", params);
    }

    public void insertTodoLabel(Long tenantId, Long todoId, Long labelId) {
        Map<String, Object> params = tenant(tenantId);
        params.put("todoId", todoId);
        params.put("labelId", labelId);
        insert("TodoDAO.insertTodoLabel", params);
    }

    public List<TodoListVO> selectLists(Long tenantId, Long userId) {
        return selectList("TodoDAO.selectLists", owner(tenantId, userId));
    }

    public Long insertList(Long tenantId, Long userId, String name, String color) {
        Map<String, Object> params = params(tenantId, userId, "name", name);
        params.put("color", color);
        return selectOne("TodoDAO.insertList", params);
    }

    public void updateList(Long tenantId, Long userId, Long listId, String name, String color) {
        Map<String, Object> params = params(tenantId, userId, "listId", listId);
        params.put("name", name);
        params.put("color", color);
        update("TodoDAO.updateList", params);
    }

    public void moveListToInbox(Long tenantId, Long userId, Long listId) {
        update("TodoDAO.moveListToInbox", params(tenantId, userId, "listId", listId));
    }

    public void deleteList(Long tenantId, Long userId, Long listId) {
        delete("TodoDAO.deleteList", params(tenantId, userId, "listId", listId));
    }

    public List<TodoLabelVO> selectLabels(Long tenantId, Long userId) {
        return selectList("TodoDAO.selectLabels", owner(tenantId, userId));
    }

    public Long insertLabel(Long tenantId, Long userId, String name) {
        return selectOne("TodoDAO.insertLabel", params(tenantId, userId, "name", name));
    }

    public void updateLabel(Long tenantId, Long userId, Long labelId, String name) {
        Map<String, Object> params = params(tenantId, userId, "labelId", labelId);
        params.put("name", name);
        update("TodoDAO.updateLabel", params);
    }

    public void deleteLabelLinks(Long tenantId, Long userId, Long labelId) {
        delete("TodoDAO.deleteLabelLinks", params(tenantId, userId, "labelId", labelId));
    }

    public void deleteLabel(Long tenantId, Long userId, Long labelId) {
        delete("TodoDAO.deleteLabel", params(tenantId, userId, "labelId", labelId));
    }

    /** 예약 작업 전용. 모든 사용자의 알림 시각이 된 할 일. */
    public List<TodoReminderVO> selectDueReminders(String now, String dayStart, List<Long> excludedTenantIds, int limit) {
        Map<String, Object> params = new HashMap<>();
        params.put("now", now);
        params.put("dayStart", dayStart);
        params.put("excludedTenantIds", excludedTenantIds);
        params.put("limit", limit);
        return selectList("TodoDAO.selectDueReminders", params);
    }

    /** 처음 기록한 경우에만 번호를 돌려준다. */
    public Long insertReminder(TodoReminderVO due) {
        Map<String, Object> params = params(due.getTenantId(), due.getUserId(), "todoId", due.getTodoId());
        params.put("remindAt", due.getRemindAt());
        return selectOne("TodoDAO.insertReminder", params);
    }

    private Map<String, Object> tenant(Long tenantId) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        return params;
    }

    private Map<String, Object> owner(Long tenantId, Long userId) {
        Map<String, Object> params = tenant(tenantId);
        params.put("userId", userId);
        return params;
    }

    private Map<String, Object> params(Long tenantId, Long userId, String key, Object value) {
        Map<String, Object> params = owner(tenantId, userId);
        params.put(key, value);
        return params;
    }

    private Map<String, Object> values(Long tenantId, Long userId, TodoSaveVO input) {
        Map<String, Object> params = owner(tenantId, userId);
        params.put("parentTodoId", input.getParentTodoId());
        params.put("listId", input.getListId());
        params.put("remindType", input.getRemindType());
        params.put("remindTime", input.getRemindTime());
        params.put("remindAt", input.getRemindAt());
        params.put("repeatType", input.getRepeatType());
        params.put("repeatDay", input.getRepeatDay());
        params.put("title", input.getTitle());
        params.put("description", input.getDescription());
        params.put("dueDate", input.getDueDate());
        params.put("priority", input.getPriority());
        params.put("scheduleYn", Boolean.TRUE.equals(input.getShowSchedule()) ? "Y" : "N");
        return params;
    }
}
