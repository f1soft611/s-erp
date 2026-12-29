package egovframework.let.system.tenants.routing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import egovframework.let.system.tenants.domain.model.SystemTenantDbVO;
import egovframework.let.system.tenants.domain.repository.SystemTenantDbDAO;

class TenantDbRoutesTest {

    private final SystemTenantDbDAO dao = mock(SystemTenantDbDAO.class);
    private long now = 1_000_000L;
    private final TenantDbRoutes routes = new TenantDbRoutes(dao, new MockEnvironment()
            .withProperty("Globals.DbType", "postgres")
            .withProperty("Globals.postgres.Url", "jdbc:postgresql://h:5432/s-erp_central"), () -> now);

    private TenantDbRoutes.Route route(String dbName, String status, String useAt) {
        SystemTenantDbVO row = new SystemTenantDbVO();
        row.setTenantId(7L);
        row.setDbName(dbName);
        row.setDbStatus(status);
        row.setUseAt(useAt);
        when(dao.selectTenantDb(7L)).thenReturn(row);
        return routes.refresh(7L);
    }

    @Test
    void anUnregisteredTenantStaysInTheCentralDatabase() {
        TenantDbRoutes.Route route = routes.byTenantId(3L);

        assertThat(route.getDbName()).isNull();
        assertThat(route.isBlocked()).isFalse();
        assertThat(routes.byTenantCode("T0000000000")).isNull();
    }

    @Test
    void thePlatformRowIsTheCentralDatabase() {
        TenantDbRoutes.Route route = route("s-erp_central", "NORMAL", "Y");

        assertThat(route.getDbName()).isNull();
        assertThat(route.isBlocked()).isFalse();
    }

    @Test
    void aReadyTenantUsesItsOwnDatabase() {
        TenantDbRoutes.Route route = route("serp_t1111111111", "NORMAL", "Y");

        assertThat(route.getDbName()).isEqualTo("serp_t1111111111");
        assertThat(route.isBlocked()).isFalse();
    }

    @Test
    void requestsReuseTheAnswerForFifteenMinutes() {
        route("serp_t1111111111", "NORMAL", "Y");

        routes.byTenantId(7L);
        now += 15 * 60 * 1000L - 1;
        routes.byTenantId(7L);
        verify(dao, times(1)).selectTenantDb(7L);

        now += 2;
        routes.byTenantId(7L);
        verify(dao, times(2)).selectTenantDb(7L);
    }

    @Test
    void loginByCodeAlwaysReadsAgainAndRemembersTheAnswer() {
        SystemTenantDbVO row = new SystemTenantDbVO();
        row.setTenantId(7L);
        row.setDbName("serp_t1111111111");
        row.setDbStatus("NORMAL");
        row.setUseAt("Y");
        when(dao.selectTenantDbByCode("T1111111111")).thenReturn(row);

        routes.byTenantCode("T1111111111");
        routes.byTenantCode("T1111111111");

        verify(dao, times(2)).selectTenantDbByCode("T1111111111");
        assertThat(routes.byTenantId(7L).getDbName()).isEqualTo("serp_t1111111111");
        verify(dao, times(0)).selectTenantDb(7L);
    }

    @Test
    void everythingElseIsBlocked() {
        assertThat(route("serp_t1111111111", "FAILED", "Y").isBlocked()).isTrue();
        assertThat(route("serp_t1111111111", "CREATING", "Y").isBlocked()).isTrue();
        assertThat(route("serp_t1111111111", "NORMAL", "N").isBlocked()).isTrue();
        assertThat(route("something_else", "NORMAL", "Y").isBlocked()).isTrue();
    }
}
