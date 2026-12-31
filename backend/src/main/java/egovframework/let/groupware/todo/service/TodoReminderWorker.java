package egovframework.let.groupware.todo.service;

import java.util.List;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

import javax.annotation.PreDestroy;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import egovframework.let.groupware.todo.domain.model.TodoReminderVO;
import egovframework.let.groupware.todo.service.impl.TodoReminderService;
import egovframework.let.system.tenants.routing.TenantDbContext;
import egovframework.let.system.tenants.routing.TenantDbRoutes;

/**
 * 1분마다 할 일 알림을 보낸다. 예약 스레드는 다른 작업과 함께 쓰므로 일을 맡기기만 하고,
 * 실제 처리는 전용 스레드에서 한다.
 */
@Component
public class TodoReminderWorker {
    private static final Logger LOGGER = LoggerFactory.getLogger(TodoReminderWorker.class);

    private final TodoReminderService reminders;
    private final TenantDbRoutes routes;
    private final Executor executor;
    private final AtomicBoolean running = new AtomicBoolean();

    @Autowired
    public TodoReminderWorker(TodoReminderService reminders, TenantDbRoutes routes) {
        this(reminders, routes, Executors.newSingleThreadExecutor(task -> {
            Thread thread = new Thread(task, "todo-reminder");
            thread.setDaemon(true);
            return thread;
        }));
    }

    public TodoReminderWorker(TodoReminderService reminders, TenantDbRoutes routes, Executor executor) {
        this.reminders = reminders;
        this.routes = routes;
        this.executor = executor;
    }

    @Scheduled(fixedDelayString = "$" + "{TODO_REMINDER_POLL_INTERVAL_MS:60000}")
    public void remind() {
        // 앞 회차가 아직 돌고 있으면 쌓지 않는다.
        if (!running.compareAndSet(false, true)) {
            return;
        }
        executor.execute(() -> {
            try {
                drain("central", routes.separatedTenantIds());
                for (String dbName : routes.tenantDatabases()) {
                    try (TenantDbContext.Scope scope = TenantDbContext.useInBackground(dbName)) {
                        drain(dbName, null);
                    }
                }
            } catch (RuntimeException ex) {
                LOGGER.warn("Todo reminder round failed: {}", ex.getClass().getSimpleName());
            } finally {
                running.set(false);
            }
        });
    }

    /** 한 DB가 실패해도 다음 DB는 계속한다. */
    private void drain(String dbName, List<Long> excludedTenantIds) {
        try {
            List<TodoReminderVO> batch;
            int sent;
            do {
                batch = reminders.due(excludedTenantIds);
                sent = 0;
                for (TodoReminderVO due : batch) {
                    sent += send(dbName, due);
                }
            } while (batch.size() == TodoReminderService.BATCH && sent > 0);
        } catch (RuntimeException ex) {
            // 메시지에는 접속 정보가 들어갈 수 있어 남기지 않는다.
            LOGGER.warn("Todo reminder failed for {}: {}", dbName, ex.getClass().getSimpleName());
        }
    }

    private int send(String dbName, TodoReminderVO due) {
        try {
            reminders.send(due);
            return 1;
        } catch (Exception ex) {
            LOGGER.warn("Todo reminder {} failed for {}: {}", due.getTodoId(), dbName, ex.getClass().getSimpleName());
            return 0;
        }
    }

    @PreDestroy
    public void shutdown() {
        if (executor instanceof ExecutorService) {
            ((ExecutorService) executor).shutdownNow();
        }
    }
}
