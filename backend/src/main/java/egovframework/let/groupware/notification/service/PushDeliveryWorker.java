package egovframework.let.groupware.notification.service;

import java.util.concurrent.Callable;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import javax.annotation.PreDestroy;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import egovframework.let.system.tenants.routing.TenantDbContext;
import egovframework.let.system.tenants.routing.TenantDbRoutes;

/**
 * 중앙 DB는 짧은 주기로, 테넌트 DB는 1분마다 하나씩 처리한다.
 * 스케줄러 스레드는 중앙 푸시·실시간 연결 유지와 같이 쓰므로 테넌트 처리는 전용 스레드에서 한다.
 */
@Component
public class PushDeliveryWorker {

    private static final Logger LOGGER = LoggerFactory.getLogger(PushDeliveryWorker.class);
    /** 한 테넌트가 밀린 알림을 비우는 데 한 바퀴에 쓸 수 있는 시간. */
    private static final long TENANT_BUDGET_NANOS = TimeUnit.SECONDS.toNanos(20);

    private final PushDeliveryService pushDeliveryService;
    private final TenantDbRoutes routes;
    private final Executor tenantExecutor;
    private final AtomicBoolean tenantRoundRunning = new AtomicBoolean();

    @Autowired
    public PushDeliveryWorker(PushDeliveryService pushDeliveryService, TenantDbRoutes routes) {
        this(pushDeliveryService, routes, Executors.newSingleThreadExecutor(task -> {
            Thread thread = new Thread(task, "tenant-push");
            thread.setDaemon(true);
            return thread;
        }));
    }

    PushDeliveryWorker(PushDeliveryService pushDeliveryService, TenantDbRoutes routes, Executor tenantExecutor) {
        this.pushDeliveryService = pushDeliveryService;
        this.routes = routes;
        this.tenantExecutor = tenantExecutor;
    }

    @Scheduled(fixedDelayString = "$" + "{WEB_PUSH_POLL_INTERVAL_MS:5000}")
    public void expandOutboxes() throws Exception {
        pushDeliveryService.expandDueOutboxes();
    }

    @Scheduled(fixedDelayString = "$" + "{WEB_PUSH_POLL_INTERVAL_MS:5000}")
    public void deliverNotifications() throws Exception {
        pushDeliveryService.deliverDueNotifications();
    }

    @Scheduled(fixedDelayString = "$" + "{WEB_PUSH_TENANT_POLL_INTERVAL_MS:60000}")
    public void deliverTenantNotifications() {
        // 앞 바퀴가 아직 돌고 있으면 쌓지 않고 다음 주기를 기다린다.
        if (!tenantRoundRunning.compareAndSet(false, true)) {
            return;
        }
        tenantExecutor.execute(() -> {
            try {
                for (String dbName : routes.tenantDatabases()) {
                    try (TenantDbContext.Scope scope = TenantDbContext.useInBackground(dbName)) {
                        drain(dbName, pushDeliveryService::expandDueOutboxes);
                        drain(dbName, pushDeliveryService::deliverDueNotifications);
                    }
                }
            } catch (RuntimeException ex) {
                LOGGER.warn("Web push tenant round failed: {}", ex.getClass().getSimpleName());
            } finally {
                tenantRoundRunning.set(false);
            }
        });
    }

    /** 처리할 것이 없거나 시간이 다 될 때까지 반복한다. 실패해도 다음 작업·다음 테넌트는 계속한다. */
    private void drain(String dbName, Callable<Integer> step) {
        long deadline = System.nanoTime() + TENANT_BUDGET_NANOS / 2;
        try {
            while (step.call() > 0 && System.nanoTime() < deadline) {
                LOGGER.debug("Web push backlog continues for {}", dbName);
            }
        } catch (Exception ex) {
            // 메시지에는 접속 정보가 들어갈 수 있어 남기지 않는다.
            LOGGER.warn("Web push processing failed for {}: {}", dbName, ex.getClass().getSimpleName());
        }
    }

    @PreDestroy
    public void shutdown() {
        if (tenantExecutor instanceof ExecutorService) {
            ((ExecutorService) tenantExecutor).shutdownNow();
        }
    }
}
