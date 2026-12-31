package egovframework.let.groupware.todo;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Executor;

import org.junit.jupiter.api.Test;

import egovframework.let.groupware.notification.service.NotificationService;
import egovframework.let.groupware.todo.domain.model.TodoReminderVO;
import egovframework.let.groupware.todo.domain.repository.TodoDAO;
import egovframework.let.groupware.todo.service.TodoReminderWorker;
import egovframework.let.groupware.todo.service.impl.TodoReminderService;
import egovframework.let.system.tenants.routing.TenantDbRoutes;

class TodoReminderTest {
    private final TodoDAO dao = mock(TodoDAO.class);
    private final NotificationService notifications = mock(NotificationService.class);

    @Test
    void onlyTheRequestThatRecordsTheSendNotifies() throws Exception {
        TodoReminderService service = new TodoReminderService(dao, notifications);
        TodoReminderVO due = due(1L);
        when(dao.insertReminder(due)).thenReturn(50L, (Long) null);
        service.send(due);
        service.send(due);
        verify(notifications, times(1)).createEvent(eq(71L), eq(9L), eq("TODO_REMINDER"), eq("TODO_REMINDER"),
                eq(50L), anyString(), anyString());
    }

    @Test
    void oneFailureDoesNotStopOthersAndSeparatedTenantsAreSkippedCentrally() throws Exception {
        TodoReminderService service = mock(TodoReminderService.class);
        TenantDbRoutes routes = mock(TenantDbRoutes.class);
        when(routes.separatedTenantIds()).thenReturn(Collections.singletonList(7L));
        when(routes.tenantDatabases()).thenReturn(Arrays.asList("serp_t0000000001", "serp_t0000000002"));
        TodoReminderVO first = due(1L);
        TodoReminderVO second = due(2L);
        when(service.due(Collections.singletonList(7L))).thenReturn(Arrays.asList(first, second));
        when(service.due(isNull())).thenThrow(new IllegalStateException("db")).thenReturn(Collections.singletonList(second));
        doThrow(new IllegalStateException("x")).when(service).send(first);
        new TodoReminderWorker(service, routes, Runnable::run).remind();
        verify(service).send(first);
        verify(service, times(2)).send(second);
    }

    @Test
    void aRunningRoundIsNotStackedAndTheSchedulerThreadDoesNotWork() throws Exception {
        TodoReminderService service = mock(TodoReminderService.class);
        List<Runnable> submitted = new ArrayList<>();
        Executor later = submitted::add;
        TodoReminderWorker worker = new TodoReminderWorker(service, mock(TenantDbRoutes.class), later);
        worker.remind();
        worker.remind();
        org.assertj.core.api.Assertions.assertThat(submitted).hasSize(1);
        verify(service, never()).due(any());
        submitted.get(0).run();
        worker.remind();
        org.assertj.core.api.Assertions.assertThat(submitted).hasSize(2);
    }

    private static TodoReminderVO due(long todoId) {
        TodoReminderVO due = new TodoReminderVO();
        due.setTenantId(71L);
        due.setUserId(9L);
        due.setTodoId(todoId);
        due.setTitle("견적 회신");
        due.setRemindAt("2026-12-31 14:00");
        return due;
    }
}
