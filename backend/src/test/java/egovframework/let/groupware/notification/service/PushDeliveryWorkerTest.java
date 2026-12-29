package egovframework.let.groupware.notification.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;

import egovframework.let.system.tenants.routing.TenantDbContext;
import egovframework.let.system.tenants.routing.TenantDbRoutes;

class PushDeliveryWorkerTest {

    @Test
    void eachTenantDatabaseIsProcessedAndOneFailureDoesNotStopTheRest() throws Exception {
        TenantDbRoutes routes = mock(TenantDbRoutes.class);
        when(routes.tenantDatabases()).thenReturn(Arrays.asList("serp_t1111111111", "serp_t2222222222"));
        PushDeliveryService service = mock(PushDeliveryService.class);
        List<String> visited = new ArrayList<String>();
        when(service.expandDueOutboxes()).thenAnswer(call -> {
            assertThat(TenantDbContext.isBackground()).isTrue();
            visited.add("expand " + TenantDbContext.current());
            if ("serp_t1111111111".equals(TenantDbContext.current())) {
                throw new IllegalStateException("down");
            }
            return 0;
        });
        when(service.deliverDueNotifications()).thenAnswer(call -> {
            visited.add("deliver " + TenantDbContext.current());
            return 0;
        });

        new PushDeliveryWorker(service, routes, Runnable::run).deliverTenantNotifications();

        assertThat(visited).containsExactly("expand serp_t1111111111", "deliver serp_t1111111111",
                "expand serp_t2222222222", "deliver serp_t2222222222");
        assertThat(TenantDbContext.current()).isNull();
    }

    @Test
    void theTenantRoundDoesNotRunOnTheSchedulerThreadAndIsNotStackedUp() throws Exception {
        TenantDbRoutes routes = mock(TenantDbRoutes.class);
        List<Runnable> queued = new ArrayList<Runnable>();
        PushDeliveryWorker worker = new PushDeliveryWorker(mock(PushDeliveryService.class), routes, queued::add);

        worker.deliverTenantNotifications();
        worker.deliverTenantNotifications();

        assertThat(queued).hasSize(1);
        verifyNoInteractions(routes);
    }

    @Test
    void aTenantWithABacklogIsDrainedWithinTheSameRound() throws Exception {
        TenantDbRoutes routes = mock(TenantDbRoutes.class);
        when(routes.tenantDatabases()).thenReturn(Arrays.asList("serp_t1111111111"));
        PushDeliveryService service = mock(PushDeliveryService.class);
        when(service.deliverDueNotifications()).thenReturn(50, 50, 0);

        new PushDeliveryWorker(service, routes, Runnable::run).deliverTenantNotifications();

        verify(service, times(3)).deliverDueNotifications();
    }
}
