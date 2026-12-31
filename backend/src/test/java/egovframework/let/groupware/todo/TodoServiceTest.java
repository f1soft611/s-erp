package egovframework.let.groupware.todo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.DuplicateKeyException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.todo.domain.model.TodoLabelVO;
import egovframework.let.groupware.todo.domain.model.TodoListVO;
import egovframework.let.groupware.todo.domain.model.TodoOrderVO;
import egovframework.let.groupware.todo.domain.model.TodoSaveVO;
import egovframework.let.groupware.todo.domain.model.TodoVO;
import egovframework.let.groupware.todo.domain.repository.TodoDAO;
import egovframework.let.groupware.todo.service.impl.TodoServiceImpl;

class TodoServiceTest {
    private final TodoDAO dao = mock(TodoDAO.class);
    private final TodoServiceImpl service = new TodoServiceImpl(dao);
    private LoginVO user;

    @BeforeEach
    void setUp() {
        user = new LoginVO();
        user.setTenantId(71L);
        user.setUniqId("9");
        when(dao.insertTodo(anyLong(), anyLong(), any())).thenReturn(100L);
        when(dao.selectTodo(71L, 9L, 100L)).thenReturn(todo(100L, null, null));
    }

    @Test
    void requiresUser() {
        assertThatThrownBy(() -> service.board(null, "2026-12-30")).hasMessageContaining("401");
    }

    @Test
    void othersTodoIsNotFound() {
        assertThatThrownBy(() -> service.update(user, 5L, input("a"))).hasMessageContaining("404");
        assertThatThrownBy(() -> service.setDone(user, 5L, true)).hasMessageContaining("404");
        assertThatThrownBy(() -> service.delete(user, 5L)).hasMessageContaining("404");
        assertThatThrownBy(() -> service.detail(user, 5L)).hasMessageContaining("404");
        verify(dao, never()).deleteTodo(anyLong(), anyLong(), anyLong());
    }

    @Test
    void rejectsInvalidInput() {
        assertInvalid(input("  "));
        assertInvalid(input(repeat(301)));
        TodoSaveVO priority = input("a");
        priority.setPriority(5);
        assertInvalid(priority);
        TodoSaveVO description = input("a");
        description.setDescription(repeat(4001));
        assertInvalid(description);
        TodoSaveVO date = input("a");
        date.setDueDate("2026-02-30");
        assertInvalid(date);
        TodoSaveVO list = input("a");
        list.setListId(999L);
        assertInvalid(list);
        TodoSaveVO label = input("a");
        label.setLabelIds(Arrays.asList(999L));
        assertInvalid(label);
        TodoSaveVO deep = input("a");
        deep.setParentTodoId(2L);
        when(dao.selectTodo(71L, 9L, 2L)).thenReturn(todo(2L, 1L, null));
        assertInvalid(deep);
        when(dao.countOpen(71L, 9L)).thenReturn(1000);
        assertInvalid(input("a"));
        verify(dao, never()).insertTodo(anyLong(), anyLong(), any());
    }

    @Test
    void reusesExistingNamesIgnoringCase() throws Exception {
        when(dao.selectLabels(71L, 9L)).thenReturn(Collections.singletonList(label(3L, "CALL")));
        when(dao.selectLists(71L, 9L)).thenReturn(Collections.singletonList(list(4L, "Sales")));
        TodoSaveVO input = input("a");
        input.setNewLabelNames(Arrays.asList("Call", "call"));
        input.setNewListName("sales");
        service.create(user, input);
        verify(dao, never()).insertLabel(anyLong(), anyLong(), anyString());
        verify(dao, never()).insertList(anyLong(), anyLong(), anyString(), any());
        verify(dao).insertTodoLabel(71L, 100L, 3L);
        assertThat(saved().getListId()).isEqualTo(4L);
        assertThat(saved().getPriority()).isEqualTo(4);
    }

    @Test
    void createsMissingNamesAndRejectsLongOnes() throws Exception {
        when(dao.insertLabel(71L, 9L, "전화")).thenReturn(7L);
        when(dao.insertList(71L, 9L, "영업", null)).thenReturn(8L);
        TodoSaveVO input = input("a");
        input.setNewLabelNames(Arrays.asList("전화"));
        input.setNewListName("영업");
        service.create(user, input);
        verify(dao).insertTodoLabel(71L, 100L, 7L);
        assertThat(saved().getListId()).isEqualTo(8L);
        TodoSaveVO longLabel = input("a");
        longLabel.setNewLabelNames(Arrays.asList(repeat(31)));
        assertInvalid(longLabel);
        TodoSaveVO longList = input("a");
        longList.setNewListName(repeat(51));
        assertInvalid(longList);
    }

    @Test
    void completingParentCompletesOpenChildren() throws Exception {
        when(dao.selectTodo(71L, 9L, 1L)).thenReturn(todo(1L, null, null));
        service.setDone(user, 1L, true);
        verify(dao).completeChildren(71L, 9L, 1L);
        verify(dao).setDone(71L, 9L, 1L, true);
    }

    @Test
    void reopeningParentLeavesChildren() throws Exception {
        when(dao.selectTodo(71L, 9L, 1L)).thenReturn(todo(1L, null, "2026-12-30T09:00:00"));
        service.setDone(user, 1L, false);
        verify(dao).setDone(71L, 9L, 1L, false);
        verify(dao, never()).completeChildren(anyLong(), anyLong(), anyLong());
    }

    @Test
    void reopeningChildReopensParent() throws Exception {
        when(dao.selectTodo(71L, 9L, 2L)).thenReturn(todo(2L, 1L, "2026-12-30T09:00:00"));
        service.setDone(user, 2L, false);
        verify(dao).setDone(71L, 9L, 1L, false);
    }

    @Test
    void addingChildReopensDoneParentAndFollowsItsList() throws Exception {
        TodoVO parent = todo(1L, null, "2026-12-30T09:00:00");
        parent.setListId(4L);
        when(dao.selectTodo(71L, 9L, 1L)).thenReturn(parent);
        TodoSaveVO input = input("child");
        input.setParentTodoId(1L);
        input.setNewListName("다른 목록");
        service.create(user, input);
        verify(dao).setDone(71L, 9L, 1L, false);
        verify(dao, never()).insertList(anyLong(), anyLong(), anyString(), any());
        assertThat(saved().getListId()).isEqualTo(4L);
    }

    @Test
    void movingParentListMovesChildren() throws Exception {
        when(dao.selectTodo(71L, 9L, 1L)).thenReturn(todo(1L, null, null));
        when(dao.selectLists(71L, 9L)).thenReturn(Collections.singletonList(list(4L, "영업")));
        TodoSaveVO input = input("a");
        input.setListId(4L);
        service.update(user, 1L, input);
        verify(dao).updateChildrenList(71L, 9L, 1L, 4L);
        verify(dao).deleteTodoLabels(71L, 1L);
    }

    @Test
    void deleteRemovesChildrenAndLabelLinks() throws Exception {
        when(dao.selectTodo(71L, 9L, 1L)).thenReturn(todo(1L, null, null));
        service.delete(user, 1L);
        org.mockito.InOrder order = org.mockito.Mockito.inOrder(dao);
        order.verify(dao).deleteTodoTreeLabels(71L, 9L, 1L);
        order.verify(dao).deleteChildren(71L, 9L, 1L);
        order.verify(dao).deleteTodo(71L, 9L, 1L);
    }

    @Test
    void deletingListMovesTodosToInbox() throws Exception {
        when(dao.selectLists(71L, 9L)).thenReturn(Collections.singletonList(list(4L, "영업")));
        service.deleteList(user, 4L);
        org.mockito.InOrder order = org.mockito.Mockito.inOrder(dao);
        order.verify(dao).moveListToInbox(71L, 9L, 4L);
        order.verify(dao).deleteList(71L, 9L, 4L);
        assertThatThrownBy(() -> service.deleteList(user, 5L)).hasMessageContaining("404");
    }

    @Test
    void duplicateListNameIsRejectedOnSave() {
        when(dao.selectLists(71L, 9L)).thenReturn(Collections.singletonList(list(4L, "Sales")));
        assertThatThrownBy(() -> service.saveList(user, null, "sales", null)).hasMessageContaining("400");
        assertThatThrownBy(() -> service.saveList(user, null, "x", "red")).hasMessageContaining("400");
    }

    @Test
    void dateMoveChangesOnlyDueDate() throws Exception {
        when(dao.selectTodo(71L, 9L, 1L)).thenReturn(todo(1L, null, null));
        TodoOrderVO order = new TodoOrderVO();
        order.setTodoId(1L);
        order.setDueDate("2027-01-02");
        service.order(user, order);
        verify(dao).updateDueDate(71L, 9L, 1L, "2027-01-02", null);
        verify(dao, never()).updateSortNo(anyLong(), anyLong(), anyLong(), anyInt());
    }

    @Test
    void reorderReusesSortValuesAndRejectsMixedGroups() throws Exception {
        TodoVO first = todo(1L, null, null);
        first.setSortNo(3);
        TodoVO second = todo(2L, null, null);
        second.setSortNo(8);
        when(dao.selectTodosByIds(71L, 9L, Arrays.asList(2L, 1L))).thenReturn(Arrays.asList(first, second));
        TodoOrderVO order = new TodoOrderVO();
        order.setTodoIds(Arrays.asList(2L, 1L));
        service.order(user, order);
        verify(dao).updateSortNo(71L, 9L, 2L, 3);
        verify(dao).updateSortNo(71L, 9L, 1L, 8);
        second.setListId(4L);
        assertThatThrownBy(() -> service.order(user, order)).hasMessageContaining("400");
        when(dao.selectTodosByIds(71L, 9L, Arrays.asList(2L, 1L))).thenReturn(new ArrayList<>());
        assertThatThrownBy(() -> service.order(user, order)).hasMessageContaining("404");
    }

    private void assertInvalid(TodoSaveVO input) {
        assertThatThrownBy(() -> service.create(user, input)).hasMessageContaining("400");
    }

    private TodoSaveVO saved() {
        ArgumentCaptor<TodoSaveVO> captor = ArgumentCaptor.forClass(TodoSaveVO.class);
        verify(dao).insertTodo(anyLong(), anyLong(), captor.capture());
        return captor.getValue();
    }

    private static TodoSaveVO input(String title) {
        TodoSaveVO input = new TodoSaveVO();
        input.setTitle(title);
        return input;
    }

    private static TodoVO todo(Long id, Long parentId, String doneAt) {
        TodoVO todo = new TodoVO();
        todo.setTodoId(id);
        todo.setParentTodoId(parentId);
        todo.setDoneAt(doneAt);
        return todo;
    }

    private static TodoListVO list(Long id, String name) {
        TodoListVO list = new TodoListVO();
        list.setListId(id);
        list.setName(name);
        return list;
    }

    private static TodoLabelVO label(Long id, String name) {
        TodoLabelVO label = new TodoLabelVO();
        label.setLabelId(id);
        label.setName(name);
        return label;
    }

    private static String repeat(int count) {
        return new String(new char[count]).replace('\0', 'a');
    }

    @Test
    void reopeningStopsAtTheOpenLimit() throws Exception {
        TodoVO done = todo(5L, null, null);
        done.setDoneAt("2026-12-01T09:00:00");
        when(dao.selectTodo(71L, 9L, 5L)).thenReturn(done);
        when(dao.countOpen(71L, 9L)).thenReturn(1000);
        assertThatThrownBy(() -> service.setDone(user, 5L, false)).hasMessageContaining("1,000");
        verify(dao, never()).setDone(71L, 9L, 5L, false);

        TodoVO child = todo(6L, 5L, null);
        child.setDoneAt("2026-12-01T09:00:00");
        when(dao.selectTodo(71L, 9L, 6L)).thenReturn(child);
        when(dao.countOpen(71L, 9L)).thenReturn(999);
        assertThatThrownBy(() -> service.setDone(user, 6L, false)).hasMessageContaining("1,000");
        TodoSaveVO added = input("a");
        added.setParentTodoId(5L);
        assertThatThrownBy(() -> service.create(user, added)).hasMessageContaining("1,000");
    }

    @Test
    void nameCreatedAtTheSameTimeAsksToTryAgain() throws Exception {
        when(dao.insertList(anyLong(), anyLong(), anyString(), any())).thenThrow(new DuplicateKeyException("x"));
        when(dao.insertLabel(anyLong(), anyLong(), anyString())).thenThrow(new DuplicateKeyException("x"));
        assertThatThrownBy(() -> service.saveList(user, null, "생산", null)).hasMessageContaining("400").hasMessageContaining("다시 시도");
        assertThatThrownBy(() -> service.saveLabel(user, null, "긴급")).hasMessageContaining("400").hasMessageContaining("다시 시도");
        TodoSaveVO list = input("a");
        list.setNewListName("생산");
        assertThatThrownBy(() -> service.create(user, list)).hasMessageContaining("다시 시도");
        TodoSaveVO label = input("a");
        label.setNewLabelNames(Collections.singletonList("긴급"));
        assertThatThrownBy(() -> service.create(user, label)).hasMessageContaining("다시 시도");
    }

    @Test
    void calendarChecksTheRange() throws Exception {
        service.calendar(user, "2026-11-29", "2027-01-02");
        verify(dao).selectByDueRange(71L, 9L, "2026-11-29", "2027-01-02");
        assertThatThrownBy(() -> service.calendar(user, "2026-12-30", "2026-12-01")).hasMessageContaining("400");
        assertThatThrownBy(() -> service.calendar(user, "2026-01-01", "2026-12-31")).hasMessageContaining("400");
        assertThatThrownBy(() -> service.calendar(user, "x", "2026-12-31")).hasMessageContaining("400");
    }

    @Test
    void showScheduleNeedsDueDateAndSurvivesPartialUpdate() throws Exception {
        TodoSaveVO noDate = input("a");
        noDate.setShowSchedule(true);
        service.create(user, noDate);
        assertThat(noDate.getShowSchedule()).isFalse();

        TodoVO current = todo(5L, null, null);
        current.setShowSchedule(true);
        when(dao.selectTodo(71L, 9L, 5L)).thenReturn(current);
        TodoSaveVO rename = input("b");
        rename.setDueDate("2026-12-31");
        service.update(user, 5L, rename);
        assertThat(rename.getShowSchedule()).isTrue();
        TodoSaveVO cleared = input("b");
        service.update(user, 5L, cleared);
        assertThat(cleared.getShowSchedule()).isFalse();
    }

    @Test
    void completingRepeatingTodoMakesTheNextOneWithItsSubtasks() throws Exception {
        String due = java.time.LocalDate.now().plusDays(1).toString();
        TodoVO parent = repeating(1L, "WEEKLY", due);
        parent.setListId(4L);
        parent.setShowSchedule(true);
        TodoVO child = todo(2L, 1L, "2026-12-30T09:00:00");
        child.setTitle("하위");
        when(dao.selectTodo(71L, 9L, 1L)).thenReturn(parent);
        when(dao.selectChildren(71L, 9L, 1L)).thenReturn(Collections.singletonList(child));
        when(dao.clearRepeat(71L, 9L, 1L)).thenReturn(1);
        service.setDone(user, 1L, true);
        ArgumentCaptor<TodoSaveVO> captor = ArgumentCaptor.forClass(TodoSaveVO.class);
        verify(dao, org.mockito.Mockito.times(2)).insertTodo(anyLong(), anyLong(), captor.capture());
        TodoSaveVO next = captor.getAllValues().get(0);
        assertThat(next.getDueDate()).isEqualTo(java.time.LocalDate.parse(due).plusWeeks(1).toString());
        assertThat(next.getRepeatType()).isEqualTo("WEEKLY");
        assertThat(next.getListId()).isEqualTo(4L);
        assertThat(next.getShowSchedule()).isTrue();
        assertThat(captor.getAllValues().get(1).getParentTodoId()).isEqualTo(100L);
        assertThat(captor.getAllValues().get(1).getTitle()).isEqualTo("하위");
    }

    @Test
    void repeatIsNotCopiedTwice() throws Exception {
        TodoVO parent = repeating(1L, "DAILY", "2026-12-31");
        when(dao.selectTodo(71L, 9L, 1L)).thenReturn(parent);
        when(dao.clearRepeat(71L, 9L, 1L)).thenReturn(0);
        service.setDone(user, 1L, true);
        parent.setDoneAt("2026-12-31T09:00:00");
        service.setDone(user, 1L, true);
        service.setDone(user, 1L, false);
        verify(dao, never()).insertTodo(anyLong(), anyLong(), any());
    }

    @Test
    void repeatNeedsDueDateAndParentAndKeepsTheMonthDay() throws Exception {
        TodoSaveVO noDate = input("a");
        noDate.setRepeatType("WEEKLY");
        service.create(user, noDate);
        assertThat(noDate.getRepeatType()).isNull();

        TodoVO current = repeating(5L, "MONTHLY", "2027-02-28");
        current.setRepeatDay(31);
        when(dao.selectTodo(71L, 9L, 5L)).thenReturn(current);
        TodoSaveVO rename = input("b");
        rename.setDueDate("2027-02-28");
        service.update(user, 5L, rename);
        assertThat(rename.getRepeatType()).isEqualTo("MONTHLY");
        assertThat(rename.getRepeatDay()).isEqualTo(31);
        TodoSaveVO moved = input("b");
        moved.setDueDate("2027-03-10");
        service.update(user, 5L, moved);
        assertThat(moved.getRepeatDay()).isEqualTo(10);
        TodoSaveVO off = input("b");
        off.setDueDate("2027-02-28");
        off.setRepeatType("NONE");
        service.update(user, 5L, off);
        assertThat(off.getRepeatType()).isNull();
        assertThat(off.getRepeatDay()).isNull();
        TodoSaveVO wrong = input("a");
        wrong.setDueDate("2027-01-01");
        wrong.setRepeatType("YEARLY");
        assertInvalid(wrong);
    }

    private static TodoVO repeating(Long id, String type, String due) {
        TodoVO todo = todo(id, null, null);
        todo.setTitle("반복");
        todo.setDueDate(due);
        todo.setPriority(4);
        todo.setRepeatType(type);
        return todo;
    }

    @Test
    void reminderIsComputedOnlyForFutureTimesOfDatedTodos() throws Exception {
        TodoSaveVO same = remind("2999-03-10", "SAME_DAY", "14:30");
        service.create(user, same);
        assertThat(same.getRemindAt()).isEqualTo("2999-03-10 14:30");
        TodoSaveVO before = remind("2999-03-01", "DAY_BEFORE", null);
        service.create(user, before);
        assertThat(before.getRemindTime()).isEqualTo("09:00");
        assertThat(before.getRemindAt()).isEqualTo("2999-02-28 09:00");
        TodoSaveVO past = remind("2020-01-01", "SAME_DAY", "09:00");
        service.create(user, past);
        assertThat(past.getRemindType()).isEqualTo("SAME_DAY");
        assertThat(past.getRemindAt()).isNull();
        TodoSaveVO noDate = remind(null, "SAME_DAY", "09:00");
        service.create(user, noDate);
        assertThat(noDate.getRemindType()).isNull();
        assertInvalid(remind("2999-03-10", "SAME_DAY", "25:00"));
        assertInvalid(remind("2999-03-10", "WEEK_BEFORE", "09:00"));
    }

    @Test
    void unrelatedEditKeepsTheReminderAndNoneClearsIt() throws Exception {
        TodoVO current = todo(5L, null, null);
        current.setDueDate("2020-01-01");
        current.setRemindType("SAME_DAY");
        current.setRemindTime("09:00");
        current.setRemindAt("2020-01-01 09:00");
        when(dao.selectTodo(71L, 9L, 5L)).thenReturn(current);
        TodoSaveVO rename = input("b");
        rename.setDueDate("2020-01-01");
        service.update(user, 5L, rename);
        assertThat(rename.getRemindAt()).isEqualTo("2020-01-01 09:00");
        TodoSaveVO off = remind("2020-01-01", "NONE", null);
        service.update(user, 5L, off);
        assertThat(off.getRemindType()).isNull();
        assertThat(off.getRemindTime()).isNull();
        assertThat(off.getRemindAt()).isNull();
        TodoOrderVO move = new TodoOrderVO();
        move.setTodoId(5L);
        move.setDueDate("2999-05-05");
        service.order(user, move);
        verify(dao).updateDueDate(71L, 9L, 5L, "2999-05-05", "2999-05-05 09:00");
    }

    private TodoSaveVO remind(String due, String type, String time) {
        TodoSaveVO input = input("a");
        input.setDueDate(due);
        input.setRemindType(type);
        input.setRemindTime(time);
        return input;
    }
}
