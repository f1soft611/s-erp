package egovframework.let.groupware.todo.service.impl;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Supplier;
import java.util.regex.Pattern;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.todo.domain.model.TodoBoardVO;
import egovframework.let.groupware.todo.domain.model.TodoLabelLinkVO;
import egovframework.let.groupware.todo.domain.model.TodoLabelVO;
import egovframework.let.groupware.todo.domain.model.TodoListVO;
import egovframework.let.groupware.todo.domain.model.TodoOrderVO;
import egovframework.let.groupware.todo.domain.model.TodoPageVO;
import egovframework.let.groupware.todo.domain.model.TodoSaveVO;
import egovframework.let.groupware.todo.domain.model.TodoVO;
import egovframework.let.groupware.todo.domain.repository.TodoDAO;
import egovframework.let.groupware.todo.service.TodoService;

@Service("todoService")
public class TodoServiceImpl implements TodoService {
    private static final int MAX_TITLE = 300;
    private static final int MAX_DESCRIPTION = 4000;
    private static final int MAX_LIST_NAME = 50;
    private static final int MAX_LABEL_NAME = 30;
    private static final int MAX_OPEN = 1000;
    private static final int PAGE_SIZE = 50;
    private static final List<String> REPEATS = Arrays.asList("DAILY", "WEEKDAY", "WEEKLY", "MONTHLY");
    private static final Pattern TIME = Pattern.compile("([01]\\d|2[0-3]):[0-5]\\d");
    private static final Pattern COLOR = Pattern.compile("#[0-9a-fA-F]{6}");

    private final TodoDAO dao;

    public TodoServiceImpl(TodoDAO dao) {
        this.dao = dao;
    }

    @Override
    @Transactional(readOnly = true)
    public TodoBoardVO board(LoginVO user, String today) throws Exception {
        long userId = userId(user);
        date(today);
        List<TodoVO> todos = withLabels(user, dao.selectBoard(user.getTenantId(), userId, today));
        return new TodoBoardVO(todos, dao.selectLists(user.getTenantId(), userId),
                dao.selectLabels(user.getTenantId(), userId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<TodoVO> detail(LoginVO user, long todoId) throws Exception {
        long userId = userId(user);
        List<TodoVO> todos = new ArrayList<>();
        todos.add(require(user, userId, todoId));
        todos.addAll(dao.selectChildren(user.getTenantId(), userId, todoId));
        return withLabels(user, todos);
    }

    @Override
    @Transactional(readOnly = true)
    public TodoPageVO completed(LoginVO user, int page, int size) throws Exception {
        long userId = userId(user);
        int limit = Math.min(Math.max(size, 1), PAGE_SIZE);
        int offset = (Math.min(Math.max(page, 1), 100000) - 1) * limit;
        return new TodoPageVO(withLabels(user, dao.selectCompleted(user.getTenantId(), userId, limit, offset)),
                dao.countCompleted(user.getTenantId(), userId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<TodoVO> calendar(LoginVO user, String from, String to) throws Exception {
        long userId = userId(user);
        date(from);
        date(to);
        long days = ChronoUnit.DAYS.between(LocalDate.parse(from), LocalDate.parse(to));
        if (days < 0 || days > 62) {
            throw invalid("조회 기간을 확인하세요.");
        }
        return dao.selectByDueRange(user.getTenantId(), userId, from, to);
    }

    @Override
    @Transactional(readOnly = true)
    public List<TodoVO> search(LoginVO user, String keyword) throws Exception {
        long userId = userId(user);
        if (!StringUtils.hasText(keyword)) {
            return Collections.emptyList();
        }
        if (keyword.length() > 100) {
            throw invalid("검색어는 100자 이하로 입력하세요.");
        }
        String escaped = keyword.trim().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        return withLabels(user, dao.searchTodos(user.getTenantId(), userId, "%" + escaped + "%"));
    }

    @Override
    @Transactional
    public TodoVO create(LoginVO user, TodoSaveVO input) throws Exception {
        long userId = userId(user);
        validate(input);
        input.setShowSchedule(input.getDueDate() != null && Boolean.TRUE.equals(input.getShowSchedule()));
        applyRepeat(input, null, input.getParentTodoId() == null);
        applyRemind(input, null, input.getParentTodoId() == null);
        int open = dao.countOpen(user.getTenantId(), userId);
        requireRoom(open, 1);
        if (input.getParentTodoId() != null) {
            TodoVO parent = require(user, userId, input.getParentTodoId());
            if (parent.getParentTodoId() != null) {
                throw invalid("하위 항목에는 하위 항목을 둘 수 없습니다.");
            }
            input.setListId(parent.getListId());
            if (parent.getDoneAt() != null) {
                requireRoom(open, 2);
                dao.setDone(user.getTenantId(), userId, parent.getTodoId(), false);
            }
        } else {
            input.setListId(listId(user, userId, input));
        }
        Set<Long> labelIds = labelIds(user, userId, input);
        Long todoId = dao.insertTodo(user.getTenantId(), userId, input);
        insertLabels(user, todoId, labelIds);
        return find(user, userId, todoId);
    }

    @Override
    @Transactional
    public TodoVO update(LoginVO user, long todoId, TodoSaveVO input) throws Exception {
        long userId = userId(user);
        TodoVO current = require(user, userId, todoId);
        validate(input);
        boolean show = input.getShowSchedule() == null ? current.isShowSchedule() : input.getShowSchedule();
        input.setShowSchedule(show && input.getDueDate() != null);
        applyRepeat(input, current, current.getParentTodoId() == null);
        applyRemind(input, current, current.getParentTodoId() == null);
        input.setListId(current.getParentTodoId() != null ? current.getListId() : listId(user, userId, input));
        Set<Long> labelIds = labelIds(user, userId, input);
        dao.updateTodo(user.getTenantId(), userId, todoId, input);
        if (current.getParentTodoId() == null && !Objects.equals(current.getListId(), input.getListId())) {
            dao.updateChildrenList(user.getTenantId(), userId, todoId, input.getListId());
        }
        dao.deleteTodoLabels(user.getTenantId(), todoId);
        insertLabels(user, todoId, labelIds);
        return find(user, userId, todoId);
    }

    @Override
    @Transactional
    public void setDone(LoginVO user, long todoId, boolean done) throws Exception {
        long userId = userId(user);
        TodoVO current = require(user, userId, todoId);
        if (done && current.getParentTodoId() == null) {
            dao.completeChildren(user.getTenantId(), userId, todoId);
        }
        // 하위를 다시 열면 상위도 연다.
        Long reopenedParent = done ? null : current.getParentTodoId();
        if (!done) {
            int reopened = current.getDoneAt() != null ? 1 : 0;
            TodoVO parent = reopenedParent == null ? null : dao.selectTodo(user.getTenantId(), userId, reopenedParent);
            if (parent != null && parent.getDoneAt() != null) {
                reopened++;
            }
            if (reopened > 0) {
                requireRoom(dao.countOpen(user.getTenantId(), userId), reopened);
            }
        }
        dao.setDone(user.getTenantId(), userId, todoId, done);
        if (reopenedParent != null) {
            dao.setDone(user.getTenantId(), userId, reopenedParent, false);
        }
        // 반복 설정은 새 할 일로 옮긴다. 지운 요청만 만들므로 두 번 눌러도 하나다.
        if (done && current.getDoneAt() == null && current.getParentTodoId() == null && current.getRepeatType() != null
                && current.getDueDate() != null && dao.clearRepeat(user.getTenantId(), userId, todoId) == 1) {
            createNext(user, userId, current);
        }
    }

    private void createNext(LoginVO user, long userId, TodoVO done) {
        List<TodoVO> todos = new ArrayList<>();
        todos.add(done);
        todos.addAll(dao.selectChildren(user.getTenantId(), userId, done.getTodoId()));
        withLabels(user, todos);
        requireRoom(dao.countOpen(user.getTenantId(), userId), todos.size());
        TodoSaveVO next = copy(done);
        next.setDueDate(TodoRepeat.next(done.getRepeatType(), LocalDate.parse(done.getDueDate()), done.getRepeatDay(),
                LocalDate.now(ZoneId.of("Asia/Seoul"))).toString());
        next.setShowSchedule(done.isShowSchedule());
        next.setRepeatType(done.getRepeatType());
        next.setRepeatDay(done.getRepeatDay());
        next.setRemindType(done.getRemindType());
        next.setRemindTime(done.getRemindTime());
        next.setRemindAt(TodoRemind.upcoming(next.getDueDate(), done.getRemindType(), done.getRemindTime()));
        Long nextId = dao.insertTodo(user.getTenantId(), userId, next);
        insertLabels(user, nextId, new LinkedHashSet<>(done.getLabelIds()));
        for (TodoVO child : todos.subList(1, todos.size())) {
            TodoSaveVO copy = copy(child);
            copy.setParentTodoId(nextId);
            copy.setShowSchedule(false);
            Long childId = dao.insertTodo(user.getTenantId(), userId, copy);
            insertLabels(user, childId, new LinkedHashSet<>(child.getLabelIds()));
        }
    }

    private TodoSaveVO copy(TodoVO todo) {
        TodoSaveVO input = new TodoSaveVO();
        input.setTitle(todo.getTitle());
        input.setDescription(todo.getDescription());
        input.setPriority(todo.getPriority());
        input.setListId(todo.getListId());
        return input;
    }

    /** 반복은 기한이 있는 상위 항목에만 둔다. 생략하면 유지하고 NONE은 해제한다. */
    private void applyRepeat(TodoSaveVO input, TodoVO current, boolean top) {
        String type = input.getRepeatType() == null && current != null ? current.getRepeatType() : input.getRepeatType();
        if (type == null || "NONE".equals(type) || !top || input.getDueDate() == null) {
            type = null;
        } else if (!REPEATS.contains(type)) {
            throw invalid("반복 주기를 확인하세요.");
        }
        Integer day = null;
        if ("MONTHLY".equals(type)) {
            // 기한을 바꾸지 않았으면 짧은 달에서 당겨진 날짜가 기준일이 되지 않게 한다.
            boolean kept = current != null && type.equals(current.getRepeatType())
                    && input.getDueDate().equals(current.getDueDate()) && current.getRepeatDay() != null;
            day = kept ? current.getRepeatDay() : LocalDate.parse(input.getDueDate()).getDayOfMonth();
        }
        input.setRepeatType(type);
        input.setRepeatDay(day);
    }

    @Override
    @Transactional
    public void order(LoginVO user, TodoOrderVO input) throws Exception {
        long userId = userId(user);
        if (input == null) {
            throw invalid("변경할 내용이 없습니다.");
        }
        List<Long> ids = input.getTodoIds();
        if (ids == null || ids.isEmpty()) {
            if (input.getTodoId() == null) {
                throw invalid("변경할 할 일이 없습니다.");
            }
            TodoVO current = require(user, userId, input.getTodoId());
            date(input.getDueDate());
            dao.updateDueDate(user.getTenantId(), userId, input.getTodoId(), input.getDueDate(),
                    TodoRemind.upcoming(input.getDueDate(), current.getRemindType(), current.getRemindTime()));
            return;
        }
        if (ids.size() > MAX_OPEN || new LinkedHashSet<>(ids).size() != ids.size() || ids.contains(null)) {
            throw invalid("순서를 바꿀 수 없습니다.");
        }
        List<TodoVO> todos = dao.selectTodosByIds(user.getTenantId(), userId, ids);
        if (todos.size() != ids.size()) {
            throw notFound();
        }
        List<Integer> sortNos = new ArrayList<>();
        for (TodoVO todo : todos) {
            if (!Objects.equals(todo.getParentTodoId(), todos.get(0).getParentTodoId())
                    || !Objects.equals(todo.getListId(), todos.get(0).getListId())) {
                throw invalid("같은 목록 안에서만 순서를 바꿀 수 있습니다.");
            }
            sortNos.add(todo.getSortNo());
        }
        // 가지고 있던 순번을 새 순서대로 나눠 주어 보내지 않은 항목의 자리를 지킨다.
        Collections.sort(sortNos);
        for (int index = 0; index < ids.size(); index++) {
            dao.updateSortNo(user.getTenantId(), userId, ids.get(index), sortNos.get(index));
        }
    }

    @Override
    @Transactional
    public void delete(LoginVO user, long todoId) throws Exception {
        long userId = userId(user);
        require(user, userId, todoId);
        dao.deleteTodoTreeLabels(user.getTenantId(), userId, todoId);
        dao.deleteChildren(user.getTenantId(), userId, todoId);
        dao.deleteTodo(user.getTenantId(), userId, todoId);
    }

    @Override
    @Transactional
    public TodoListVO saveList(LoginVO user, Long listId, String name, String color) throws Exception {
        long userId = userId(user);
        String clean = name(name, MAX_LIST_NAME, "목록");
        String cleanColor = StringUtils.hasText(color) ? color : null;
        if (cleanColor != null && !COLOR.matcher(cleanColor).matches()) {
            throw invalid("색을 확인하세요.");
        }
        List<TodoListVO> lists = dao.selectLists(user.getTenantId(), userId);
        boolean owned = listId == null;
        for (TodoListVO list : lists) {
            if (list.getListId().equals(listId)) {
                owned = true;
            } else if (list.getName().equalsIgnoreCase(clean)) {
                throw invalid("같은 이름의 목록이 있습니다.");
            }
        }
        if (!owned) {
            throw notFound();
        }
        Long savedId = listId;
        if (savedId == null) {
            savedId = uniquely("목록", () -> dao.insertList(user.getTenantId(), userId, clean, cleanColor));
        } else {
            Long id = savedId;
            uniquely("목록", () -> {
                dao.updateList(user.getTenantId(), userId, id, clean, cleanColor);
                return id;
            });
        }
        TodoListVO saved = new TodoListVO();
        saved.setListId(savedId);
        saved.setName(clean);
        saved.setColor(cleanColor);
        return saved;
    }

    @Override
    @Transactional
    public void deleteList(LoginVO user, long listId) throws Exception {
        long userId = userId(user);
        if (!listIds(user, userId).contains(listId)) {
            throw notFound();
        }
        dao.moveListToInbox(user.getTenantId(), userId, listId);
        dao.deleteList(user.getTenantId(), userId, listId);
    }

    @Override
    @Transactional
    public TodoLabelVO saveLabel(LoginVO user, Long labelId, String name) throws Exception {
        long userId = userId(user);
        String clean = name(name, MAX_LABEL_NAME, "라벨");
        boolean owned = labelId == null;
        for (TodoLabelVO label : dao.selectLabels(user.getTenantId(), userId)) {
            if (label.getLabelId().equals(labelId)) {
                owned = true;
            } else if (label.getName().equalsIgnoreCase(clean)) {
                throw invalid("같은 이름의 라벨이 있습니다.");
            }
        }
        if (!owned) {
            throw notFound();
        }
        Long savedId = labelId;
        if (savedId == null) {
            savedId = uniquely("라벨", () -> dao.insertLabel(user.getTenantId(), userId, clean));
        } else {
            Long id = savedId;
            uniquely("라벨", () -> {
                dao.updateLabel(user.getTenantId(), userId, id, clean);
                return id;
            });
        }
        TodoLabelVO saved = new TodoLabelVO();
        saved.setLabelId(savedId);
        saved.setName(clean);
        return saved;
    }

    @Override
    @Transactional
    public void deleteLabel(LoginVO user, long labelId) throws Exception {
        long userId = userId(user);
        boolean owned = false;
        for (TodoLabelVO label : dao.selectLabels(user.getTenantId(), userId)) {
            owned = owned || label.getLabelId() == labelId;
        }
        if (!owned) {
            throw notFound();
        }
        dao.deleteLabelLinks(user.getTenantId(), userId, labelId);
        dao.deleteLabel(user.getTenantId(), userId, labelId);
    }

    private void requireRoom(int open, int added) {
        if (open + added > MAX_OPEN) {
            throw invalid("미완료 할 일은 1,000건까지 등록할 수 있습니다.");
        }
    }

    /** 같은 이름을 동시에 만들면 유일 제약에 걸린다. 다시 시도하면 만들어진 이름을 그대로 쓴다. */
    private <T> T uniquely(String kind, Supplier<T> write) {
        try {
            return write.get();
        } catch (DuplicateKeyException exception) {
            throw invalid("같은 이름의 " + kind + "이(가) 방금 만들어졌습니다. 다시 시도해 주세요.");
        }
    }

    private TodoVO require(LoginVO user, long userId, long todoId) {
        TodoVO todo = dao.selectTodo(user.getTenantId(), userId, todoId);
        if (todo == null) {
            throw notFound();
        }
        return todo;
    }

    private TodoVO find(LoginVO user, long userId, long todoId) {
        return withLabels(user, Collections.singletonList(require(user, userId, todoId))).get(0);
    }

    private List<TodoVO> withLabels(LoginVO user, List<TodoVO> todos) {
        if (todos.isEmpty()) {
            return todos;
        }
        Map<Long, TodoVO> byId = new HashMap<>();
        for (TodoVO todo : todos) {
            byId.put(todo.getTodoId(), todo);
        }
        for (TodoLabelLinkVO link : dao.selectTodoLabels(user.getTenantId(), new ArrayList<>(byId.keySet()))) {
            byId.get(link.getTodoId()).getLabelIds().add(link.getLabelId());
        }
        return todos;
    }

    private Set<Long> listIds(LoginVO user, long userId) {
        Set<Long> ids = new LinkedHashSet<>();
        for (TodoListVO list : dao.selectLists(user.getTenantId(), userId)) {
            ids.add(list.getListId());
        }
        return ids;
    }

    /** 새 이름이 있으면 같은 이름을 다시 쓰고, 없으면 만든다. */
    private Long listId(LoginVO user, long userId, TodoSaveVO input) {
        if (StringUtils.hasText(input.getNewListName())) {
            String name = name(input.getNewListName(), MAX_LIST_NAME, "목록");
            for (TodoListVO list : dao.selectLists(user.getTenantId(), userId)) {
                if (list.getName().equalsIgnoreCase(name)) {
                    return list.getListId();
                }
            }
            return uniquely("목록", () -> dao.insertList(user.getTenantId(), userId, name, null));
        }
        if (input.getListId() != null && !listIds(user, userId).contains(input.getListId())) {
            throw invalid("목록을 확인하세요.");
        }
        return input.getListId();
    }

    private Set<Long> labelIds(LoginVO user, long userId, TodoSaveVO input) {
        Map<String, Long> byName = new LinkedHashMap<>();
        for (TodoLabelVO label : dao.selectLabels(user.getTenantId(), userId)) {
            byName.put(label.getName().toLowerCase(), label.getLabelId());
        }
        Set<Long> ids = new LinkedHashSet<>();
        if (input.getLabelIds() != null) {
            for (Long id : input.getLabelIds()) {
                if (!byName.containsValue(id)) {
                    throw invalid("라벨을 확인하세요.");
                }
                ids.add(id);
            }
        }
        if (input.getNewLabelNames() != null) {
            for (String raw : input.getNewLabelNames()) {
                String name = name(raw, MAX_LABEL_NAME, "라벨");
                Long id = byName.get(name.toLowerCase());
                if (id == null) {
                    id = uniquely("라벨", () -> dao.insertLabel(user.getTenantId(), userId, name));
                    byName.put(name.toLowerCase(), id);
                }
                ids.add(id);
            }
        }
        return ids;
    }

    private void insertLabels(LoginVO user, Long todoId, Set<Long> labelIds) {
        for (Long labelId : labelIds) {
            dao.insertTodoLabel(user.getTenantId(), todoId, labelId);
        }
    }

    private void validate(TodoSaveVO input) {
        if (input == null || !StringUtils.hasText(input.getTitle()) || input.getTitle().length() > MAX_TITLE) {
            throw invalid("제목은 1~300자로 입력하세요.");
        }
        if (input.getDescription() != null && input.getDescription().length() > MAX_DESCRIPTION) {
            throw invalid("설명은 4000자 이하로 입력하세요.");
        }
        input.setDueDate(StringUtils.hasText(input.getDueDate()) ? input.getDueDate() : null);
        if (input.getDueDate() != null) {
            date(input.getDueDate());
        }
        if (input.getPriority() == null) {
            input.setPriority(4);
        }
        if (input.getPriority() < 1 || input.getPriority() > 4) {
            throw invalid("우선순위를 확인하세요.");
        }
    }

    /** 알림은 기한이 있는 상위 항목에만 둔다. 생략하면 유지하고 NONE은 해제한다. */
    private void applyRemind(TodoSaveVO input, TodoVO current, boolean top) {
        String type = input.getRemindType() == null && current != null ? current.getRemindType() : input.getRemindType();
        String time = input.getRemindTime() == null && current != null ? current.getRemindTime() : input.getRemindTime();
        if (type == null || "NONE".equals(type) || !top || input.getDueDate() == null) {
            input.setRemindType(null);
            input.setRemindTime(null);
            input.setRemindAt(null);
            return;
        }
        time = time == null ? "09:00" : time;
        if (!("SAME_DAY".equals(type) || "DAY_BEFORE".equals(type)) || !TIME.matcher(time).matches()) {
            throw invalid("알림 설정을 확인하세요.");
        }
        // 알림과 상관없는 수정은 잡아 둔 시각을 그대로 둔다.
        boolean unchanged = current != null && type.equals(current.getRemindType()) && time.equals(current.getRemindTime())
                && input.getDueDate().equals(current.getDueDate());
        input.setRemindType(type);
        input.setRemindTime(time);
        input.setRemindAt(unchanged ? current.getRemindAt() : TodoRemind.upcoming(input.getDueDate(), type, time));
    }

    private String name(String value, int max, String kind) {
        String name = value == null ? "" : value.trim();
        if (name.isEmpty() || name.length() > max) {
            throw invalid(kind + " 이름은 1~" + max + "자로 입력하세요.");
        }
        return name;
    }

    private void date(String value) {
        try {
            if (value == null) {
                throw invalid("날짜를 확인하세요.");
            }
            LocalDate.parse(value);
        } catch (DateTimeParseException exception) {
            throw invalid("날짜를 확인하세요.");
        }
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "할 일을 찾을 수 없습니다.");
    }

    private ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private long userId(LoginVO user) {
        if (user != null && user.getTenantId() != null && user.getTenantId() > 0
                && StringUtils.hasText(user.getUniqId()) && user.getUniqId().trim().matches("[1-9][0-9]{0,17}")) {
            return Long.parseLong(user.getUniqId().trim());
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
    }
}
