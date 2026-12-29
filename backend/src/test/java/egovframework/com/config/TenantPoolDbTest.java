package egovframework.com.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import javax.sql.DataSource;

import org.egovframe.rte.fdl.idgnr.impl.EgovTableIdGnrServiceImpl;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.support.TransactionTemplate;

import egovframework.let.common.idsequence.domain.repository.IdSequenceIndependentDAO;
import egovframework.let.system.tenants.routing.TenantDbContext;

/**
 * 테넌트 풀(업무 3, 채번 1)에서 저장이 서로를 기다리며 멈추지 않는지 확인한다.
 * 일회용 DB의 s-erp_central 을 테넌트 DB처럼 골라 작은 풀을 만든다.
 */
@EnabledIfEnvironmentVariable(named = "SERP_TENANT_TEST_URL", matches = "jdbc:postgresql://127\\.0\\.0\\.1:.*")
class TenantPoolDbTest {

    private static DataSource business;
    private static DataSource sequence;

    @BeforeAll
    static void pools() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("Globals.DbType", "postgresql")
                .withProperty("Globals.postgresql.DriverClassName", "org.postgresql.Driver")
                .withProperty("Globals.postgresql.Url", System.getenv("SERP_TENANT_TEST_URL"))
                .withProperty("Globals.postgresql.UserName", "spike")
                .withProperty("Globals.postgresql.Password", "")
                .withProperty("Globals.Pool.MaxWaitMillis", "3000");
        EgovConfigAppDatasource config = new EgovConfigAppDatasource();
        config.env = env;
        config.init();
        business = config.dataSource();
        sequence = config.sequenceDataSource();
    }

    @AfterAll
    static void close() throws Exception {
        ((AutoCloseable) business).close();
        ((AutoCloseable) sequence).close();
    }

    private static <T> T inTenant(java.util.concurrent.Callable<T> work) {
        try (TenantDbContext.Scope scope = TenantDbContext.use("s-erp_central")) {
            return work.call();
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    @Test
    void anOpenBusinessTransactionDoesNotKeepTheSequenceConnection() throws Exception {
        IdSequenceIndependentDAO dao = new IdSequenceIndependentDAO(sequence);
        TransactionTemplate transaction = new TransactionTemplate(new DataSourceTransactionManager(business));

        inTenant(() -> transaction.execute(status -> {
            dao.nextValue("POOL_TEST", "a", "b");
            // 저장이 아직 끝나지 않았어도 다른 저장이 번호를 받을 수 있어야 한다.
            try {
                return CompletableFuture.supplyAsync(() -> inTenant(() -> dao.nextValue("POOL_TEST", "c", "d")))
                        .get(10, TimeUnit.SECONDS);
            } catch (Exception ex) {
                throw new IllegalStateException(ex);
            }
        }));
    }

    @Test
    void masterCodesAreIssuedWhileEveryBusinessConnectionIsInUse() throws Exception {
        EgovConfigAppIdGen config = new EgovConfigAppIdGen();
        ReflectionTestUtils.setField(config, "dataSource", business);
        ReflectionTestUtils.setField(config, "egovDataSource", business);
        ReflectionTestUtils.setField(config, "sequenceDataSource", sequence);
        List<EgovTableIdGnrServiceImpl> generators = new ArrayList<>();
        generators.add(config.codeIdGnrService());
        generators.add(config.customerCodeIdGnrService());
        generators.add(config.materialCodeIdGnrService());
        generators.add(config.warehouseCodeIdGnrService());

        inTenant(() -> {
            try (Connection a = business.getConnection();
                    Connection b = business.getConnection();
                    Connection c = business.getConnection()) {
                for (EgovTableIdGnrServiceImpl generator : generators) {
                    assertThat(generator.getNextStringId()).isNotBlank();
                }
            }
            return null;
        });
    }
}
