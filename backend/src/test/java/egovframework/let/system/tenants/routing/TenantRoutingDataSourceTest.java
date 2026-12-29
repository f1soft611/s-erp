package egovframework.let.system.tenants.routing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.sql.Connection;
import java.util.ArrayList;
import java.util.List;

import org.apache.commons.dbcp2.BasicDataSource;
import org.junit.jupiter.api.Test;

class TenantRoutingDataSourceTest {

    private final BasicDataSource central = mock(BasicDataSource.class);
    private final BasicDataSource tenant = mock(BasicDataSource.class);
    private final List<String> created = new ArrayList<>();
    private final TenantRoutingDataSource routing = new TenantRoutingDataSource(central, dbName -> {
        created.add(dbName);
        return tenant;
    });

    @Test
    void usesTheCentralPoolUnlessATenantIsSelected() throws Exception {
        Connection centralConnection = mock(Connection.class);
        Connection tenantConnection = mock(Connection.class);
        when(central.getConnection()).thenReturn(centralConnection);
        when(tenant.getConnection()).thenReturn(tenantConnection);

        assertThat(routing.getConnection()).isSameAs(centralConnection);
        try (TenantDbContext.Scope scope = TenantDbContext.use("serp_t1111111111")) {
            assertThat(routing.getConnection()).isSameAs(tenantConnection);
            assertThat(routing.getConnection()).isSameAs(tenantConnection);
        }
        assertThat(routing.getConnection()).isSameAs(centralConnection);
        assertThat(created).containsExactly("serp_t1111111111");
    }

    @Test
    void closingAScopeRestoresThePreviousChoice() {
        try (TenantDbContext.Scope outer = TenantDbContext.use("serp_t1111111111")) {
            try (TenantDbContext.Scope inner = TenantDbContext.use(null)) {
                assertThat(TenantDbContext.current()).isNull();
            }
            assertThat(TenantDbContext.current()).isEqualTo("serp_t1111111111");
        }
        assertThat(TenantDbContext.current()).isNull();
    }

    @Test
    void closeShutsDownEveryPool() throws Exception {
        try (TenantDbContext.Scope scope = TenantDbContext.use("serp_t1111111111")) {
            routing.getConnection();
        }

        routing.close();

        verify(tenant).close();
        verify(central).close();
    }

    @Test
    void replacesOnlyTheDatabaseNameOfTheConfiguredUrl() {
        assertThat(TenantRoutingDataSource.withDatabase("jdbc:log4jdbc:postgresql://h:5432/s-erp_central?a=1", "serp_t1111111111"))
                .isEqualTo("jdbc:log4jdbc:postgresql://h:5432/serp_t1111111111?a=1");
        assertThat(TenantRoutingDataSource.databaseOf("jdbc:postgresql://h:5432/s-erp_central?a=/x")).isEqualTo("s-erp_central");
    }
}
