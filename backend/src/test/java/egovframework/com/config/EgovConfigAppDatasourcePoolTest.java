package egovframework.com.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.apache.commons.dbcp2.BasicDataSource;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

/** 커넥션 풀 크기: 기본 20, Globals.Pool.MaxTotal 로 변경 가능. 세 풀 모두 같은 값. */
class EgovConfigAppDatasourcePoolTest {

    private static BasicDataSource central(javax.sql.DataSource routing) {
        return (BasicDataSource) ((egovframework.let.system.tenants.routing.TenantRoutingDataSource) routing).getCentral();
    }

    @Test
    void poolDefaultsToTwenty() {
        EgovConfigAppDatasource config = configWith(new MockEnvironment());

        assertThat(((BasicDataSource) config.platformDataSource()).getMaxTotal()).isEqualTo(20);
        assertThat(((BasicDataSource) config.centralDataSource()).getMaxTotal()).isEqualTo(20);
        assertThat(central(config.dataSource()).getMaxTotal()).isEqualTo(20);
    }

    @Test
    void poolSizeCanBeOverriddenByProperty() {
        EgovConfigAppDatasource config = configWith(new MockEnvironment().withProperty("Globals.Pool.MaxTotal", "30"));

        assertThat(central(config.dataSource()).getMaxTotal()).isEqualTo(30);
    }

    @Test
    void waitForConnectionIsBoundedAndOverridable() {
        BasicDataSource byDefault = central(configWith(new MockEnvironment()).dataSource());
        BasicDataSource overridden = central(configWith(new MockEnvironment().withProperty("Globals.Pool.MaxWaitMillis", "5000")).dataSource());

        assertThat(byDefault.getMaxWaitDuration().toMillis()).isEqualTo(20000L);
        assertThat(overridden.getMaxWaitDuration().toMillis()).isEqualTo(5000L);
    }

    private static BasicDataSource tenantPool(javax.sql.DataSource routing, boolean background) {
        try (egovframework.let.system.tenants.routing.TenantDbContext.Scope scope = background
                ? egovframework.let.system.tenants.routing.TenantDbContext.useInBackground("serp_t1111111111")
                : egovframework.let.system.tenants.routing.TenantDbContext.use("serp_t1111111111")) {
            return (BasicDataSource) ((egovframework.let.system.tenants.routing.TenantRoutingDataSource) routing)
                    .currentPool();
        }
    }

    @Test
    void tenantPoolsDefaultToTenAndCanBeOverridden() {
        assertThat(tenantPool(configWith(new MockEnvironment()).dataSource(), false).getMaxTotal()).isEqualTo(10);
        assertThat(tenantPool(configWith(new MockEnvironment().withProperty("Globals.TenantPool.MaxTotal", "25"))
                .dataSource(), false).getMaxTotal()).isEqualTo(25);
    }

    @Test
    void backgroundWorkKeepsNoIdleTenantConnection() {
        EgovConfigAppDatasource config = configWith(new MockEnvironment());
        javax.sql.DataSource routing = config.dataSource();

        assertThat(tenantPool(routing, true).getMaxIdle()).isZero();
        assertThat(tenantPool(routing, false).getMaxIdle()).isEqualTo(10);
        assertThat(tenantPool(config.sequenceDataSource(), true).getMaxIdle()).isZero();
    }

    private static EgovConfigAppDatasource configWith(MockEnvironment env) {
        env.setProperty("Globals.DbType", "postgres");
        env.setProperty("Globals.postgres.DriverClassName", "org.postgresql.Driver");
        env.setProperty("Globals.postgres.Url", "jdbc:postgresql://localhost:5432/none");
        env.setProperty("Globals.postgres.UserName", "u");
        env.setProperty("Globals.postgres.Password", "p");
        EgovConfigAppDatasource config = new EgovConfigAppDatasource();
        config.env = env;
        config.init();
        return config;
    }
}
