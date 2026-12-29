package egovframework.let.system.tenants.repository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.io.InputStream;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.mapping.Environment;
import org.apache.ibatis.session.Configuration;
import org.apache.ibatis.session.SqlSessionFactoryBuilder;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.mybatis.spring.SqlSessionTemplate;
import org.mybatis.spring.transaction.SpringManagedTransactionFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import egovframework.let.system.tenants.domain.model.SystemTenantDbVO;
import egovframework.let.system.tenants.domain.repository.SystemTenantDbDAO;

/** scripts/test-tenant-provisioning.sh 로 실행한다. 일회용 DB 가 없으면 건너뛴다. */
class TenantDbProgressDbTest {

    private static SystemTenantDbDAO dao;
    private static JdbcTemplate jdbc;

    @BeforeAll
    static void connect() throws Exception {
        String url = System.getenv("SERP_TENANT_TEST_URL");
        assumeTrue(url != null);
        DriverManagerDataSource dataSource = new DriverManagerDataSource(url, "spike", "");
        jdbc = new JdbcTemplate(dataSource);
        Configuration configuration = new Configuration(
                new Environment("test", new SpringManagedTransactionFactory(), dataSource));
        String resource = "egovframework/mapper/let/system/tenants/SystemTenantDb_SQL_postgresql.xml";
        try (InputStream stream = TenantDbProgressDbTest.class.getClassLoader().getResourceAsStream(resource)) {
            new XMLMapperBuilder(stream, configuration, resource, configuration.getSqlFragments()).parse();
        }
        dao = new SystemTenantDbDAO(new SqlSessionTemplate(new SqlSessionFactoryBuilder().build(configuration)));
    }

    private static Long insert(String code) {
        Long id = dao.nextTenantId();
        dao.insertTenantDb(id, "run-a", code, "회사 " + code, "serp_" + code.toLowerCase(), "{\"a\":\"한글\"}", null);
        return id;
    }

    @Test
    void registersWithANewTenantIdAndKeepsTheInput() {
        Long first = insert("T1111111111");
        SystemTenantDbVO row = dao.selectTenantDb(first);

        assertThat(dao.nextTenantId()).isGreaterThan(first);
        assertThat(row.getDbStatus()).isEqualTo("CREATING");
        assertThat(row.getRegisterPayload()).contains("한글");
        assertThat(row.getDbCreatedAt()).isNull();
        assertThatThrownBy(() -> insert("T1111111111")).hasMessageContaining("uk_system_tenant_db");
    }

    @Test
    void onlyFailedOrStaleRowsCanBeClaimedOnce() {
        Long id = insert("T2222222222");
        assertThat(dao.claimForRun(id, "run-b", null)).as("running").isZero();

        assertThat(dao.markFailed(id, "run-a", "SCHEMA")).isEqualTo(1);
        assertThat(dao.selectTenantDb(id).getFailedStep()).isEqualTo("SCHEMA");
        assertThat(dao.claimForRun(id, "run-b", null)).isEqualTo(1);
        assertThat(dao.claimForRun(id, "run-c", null)).as("second caller").isZero();

        jdbc.update("UPDATE tb_system_tenant_db SET updated_at = CURRENT_TIMESTAMP - INTERVAL '11 minutes' WHERE tenant_id = ?", id);
        assertThat(dao.claimForRun(id, "run-c", null)).as("stale").isEqualTo(1);
        assertThat(dao.touch(id, "run-c")).isEqualTo(1);
        assertThat(dao.claimForRun(id, "run-d", null)).isZero();
    }

    @Test
    void aReplacedRunCanNoLongerChangeTheRecord() {
        Long id = insert("T4444444444");
        jdbc.update("UPDATE tb_system_tenant_db SET updated_at = CURRENT_TIMESTAMP - INTERVAL '11 minutes' WHERE tenant_id = ?", id);
        assertThat(dao.claimForRun(id, "run-b", null)).isEqualTo(1);

        assertThat(dao.touch(id, "run-a")).isZero();
        assertThat(dao.markFailed(id, "run-a", "SEED")).isZero();
        assertThat(dao.markNormal(id, "run-a", "2")).isZero();
        assertThat(dao.updateInput(id, "run-a", "옛 이름", "{}")).isZero();
        assertThat(dao.markNormal(id, "run-b", "2")).isEqualTo(1);
        assertThat(dao.markFailed(id, "run-a", "SEED")).isZero();
        assertThat(dao.selectTenantDb(id).getDbStatus()).isEqualTo("NORMAL");
    }

    @Test
    void successClearsTheStoredInput() {
        Long id = insert("T3333333333");
        dao.markDbCreated(id);
        assertThat(dao.updateInput(id, "run-a", "새 이름", "{}")).isEqualTo(1);
        assertThat(dao.markNormal(id, "run-a", "2")).isEqualTo(1);

        SystemTenantDbVO row = dao.selectTenantDb(id);
        assertThat(row.getDbStatus()).isEqualTo("NORMAL");
        assertThat(row.getAppliedVersion()).isEqualTo("2");
        assertThat(row.getTenantName()).isEqualTo("새 이름");
        assertThat(row.getDbCreatedAt()).isNotNull();
        assertThat(row.getRegisterPayload()).isNull();
        assertThat(row.getFailedStep()).isNull();
        assertThat(dao.claimForRun(id, "run-z", null)).isZero();
    }
}
