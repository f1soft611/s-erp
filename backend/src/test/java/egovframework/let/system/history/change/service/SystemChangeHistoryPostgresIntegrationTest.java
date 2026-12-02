package egovframework.let.system.history.change.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.time.LocalDate;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import javax.sql.DataSource;

import org.apache.ibatis.session.SqlSessionFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mybatis.spring.SqlSessionFactoryBean;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.test.context.junit.jupiter.SpringExtension;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionCallbackWithoutResult;
import org.springframework.transaction.support.TransactionTemplate;

import egovframework.let.system.history.change.domain.model.SystemChangeHistoryRowVO;
import egovframework.let.system.history.change.domain.model.SystemChangeHistorySearchVO;
import egovframework.let.system.history.change.domain.repository.SystemChangeHistoryDAO;
import egovframework.let.system.history.change.service.SystemChangeHistoryService.ChangeHistoryPage;
import egovframework.let.system.history.change.service.impl.SystemChangeHistoryServiceImpl;

/**
 * 실제 PostgreSQL에서 savepoint(NESTED) 동작과 조회 SQL을 확인한다. 격리 테스트 DB(127.0.0.1, 이름 검증)에서만 실행하며
 * 이 테스트가 만든 테이블만 다시 만든다. 실행 예:
 * {@code SALES_DECIMAL_TEST_URL=jdbc:postgresql://127.0.0.1:5432/sales_decimal_isolated_test mvn test -Dtest=SystemChangeHistoryPostgresIntegrationTest}
 */
@ExtendWith(SpringExtension.class)
@ContextConfiguration(classes = SystemChangeHistoryPostgresIntegrationTest.Config.class)
@EnabledIfEnvironmentVariable(named = "SALES_DECIMAL_TEST_URL",
        matches = "jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/sales_decimal_isolated_test")
class SystemChangeHistoryPostgresIntegrationTest {

    @Configuration
    static class Config {
        @Bean
        DataSource dataSource() throws Exception {
            DriverManagerDataSource source = new DriverManagerDataSource(
                    System.getenv("SALES_DECIMAL_TEST_URL"), "postgres",
                    System.getenv().getOrDefault("SALES_DECIMAL_TEST_PASSWORD", ""));
            JdbcTemplate jdbc = new JdbcTemplate(source);
            if (!"sales_decimal_isolated_test".equals(jdbc.queryForObject("SELECT current_database()", String.class))) {
                throw new IllegalStateException("An isolated test database is required");
            }
            for (String table : new String[] { "tb_system_change_history", "tb_savepoint_probe", "tb_user",
                    "tb_login_account" }) {
                jdbc.execute("DROP TABLE IF EXISTS " + table + " CASCADE");
            }
            // 운영과 같은 스크립트로 테이블을 만든다(CHECK·인덱스 포함).
            jdbc.execute(new String(Files.readAllBytes(Paths.get(
                    "DATABASE/20261201/20261201_005_create_system_change_history.sql")), StandardCharsets.UTF_8));
            // doc_no 가 'FAIL' 이면 이력 INSERT 가 DB 오류로 실패하도록 만든다(업무 쓰기는 영향 없음).
            jdbc.execute("ALTER TABLE tb_system_change_history ADD CONSTRAINT ck_probe_fail "
                    + "CHECK (doc_no IS DISTINCT FROM 'FAIL')");
            jdbc.execute("CREATE TABLE tb_savepoint_probe (id bigserial PRIMARY KEY, note text)");
            jdbc.execute("CREATE TABLE tb_login_account (login_id bigint, tenant_id bigint, login_code text)");
            jdbc.execute("CREATE TABLE tb_user (login_id bigint, tenant_id bigint, user_nm text)");
            jdbc.update("INSERT INTO tb_login_account VALUES (1, 71, 'hong.gd')");
            jdbc.update("INSERT INTO tb_user VALUES (1, 71, '홍길동')");
            return source;
        }

        @Bean
        PlatformTransactionManager transactionManager(DataSource source) {
            return new DataSourceTransactionManager(source);
        }

        @Bean(name = "sqlSession")
        SqlSessionFactory sqlSessionFactory(DataSource source) throws Exception {
            SqlSessionFactoryBean factory = new SqlSessionFactoryBean();
            factory.setDataSource(source);
            factory.setConfigLocation(new ClassPathResource("egovframework/mapper/config/mapper-config.xml"));
            factory.setMapperLocations(new ClassPathResource(
                    "egovframework/mapper/let/system/history/change/EgovSystemChangeHistory_SQL_postgresql.xml"));
            return factory.getObject();
        }

        @Bean
        SystemChangeHistoryDAO dao(SqlSessionFactory factory) {
            SystemChangeHistoryDAO dao = new SystemChangeHistoryDAO();
            dao.setSqlSessionFactory(factory);
            return dao;
        }
    }

    @Autowired private DataSource dataSource;
    @Autowired private PlatformTransactionManager transactionManager;
    @Autowired private SystemChangeHistoryDAO dao;

    private JdbcTemplate jdbc;
    private TransactionTemplate business;
    private SystemChangeHistoryServiceImpl service;

    @BeforeEach
    void setUp() {
        jdbc = new JdbcTemplate(dataSource);
        jdbc.update("DELETE FROM tb_system_change_history");
        jdbc.update("DELETE FROM tb_savepoint_probe");
        business = new TransactionTemplate(transactionManager);
        service = new SystemChangeHistoryServiceImpl(dao, transactionManager);
    }

    private long count(String table) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Long.class);
    }

    private Map<String, Object> snapshot(String remark) {
        Map<String, Object> map = new HashMap<String, Object>();
        map.put("remark", remark);
        return map;
    }

    @Test
    void historyInsertFailureDoesNotRollBackTheBusinessWrite() {
        business.execute(new TransactionCallbackWithoutResult() {
            @Override
            protected void doInTransactionWithoutResult(org.springframework.transaction.TransactionStatus status) {
                jdbc.update("INSERT INTO tb_savepoint_probe (note) VALUES ('business')");
                // doc_no 'FAIL' 은 CHECK 위반으로 DB 오류가 난다. savepoint 가 없으면 트랜잭션 전체가 abort 된다.
                service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong.gd", 1L, "FAIL", snapshot("x"));
                jdbc.update("INSERT INTO tb_savepoint_probe (note) VALUES ('after-history-failure')");
            }
        });

        assertThat(count("tb_savepoint_probe")).isEqualTo(2L);
        assertThat(count("tb_system_change_history")).isZero();
    }

    @Test
    void snapshotQueryFailureDoesNotAbortTheBusinessTransaction() {
        business.execute(new TransactionCallbackWithoutResult() {
            @Override
            protected void doInTransactionWithoutResult(org.springframework.transaction.TransactionStatus status) {
                jdbc.update("INSERT INTO tb_savepoint_probe (note) VALUES ('business')");
                service.recordCreateWithSnapshot(ChangeDoc.SALES_ORDER, 71L, "hong.gd", 1L, "SO-1",
                        () -> jdbc.queryForObject("SELECT 1 / 0", Integer.class));
                jdbc.update("INSERT INTO tb_savepoint_probe (note) VALUES ('after-history-failure')");
            }
        });

        assertThat(count("tb_savepoint_probe")).isEqualTo(2L);
        assertThat(count("tb_system_change_history")).isZero();
    }

    @Test
    void reloadedSnapshotInsertFailureDoesNotAbortTheBusinessTransaction() {
        business.execute(new TransactionCallbackWithoutResult() {
            @Override
            protected void doInTransactionWithoutResult(org.springframework.transaction.TransactionStatus status) {
                jdbc.update("INSERT INTO tb_savepoint_probe (note) VALUES ('business')");
                service.recordCreateWithSnapshot(ChangeDoc.SALES_ORDER, 71L, "hong.gd", 1L, "FAIL",
                        () -> snapshot("saved"));
                jdbc.update("INSERT INTO tb_savepoint_probe (note) VALUES ('after-history-failure')");
            }
        });

        assertThat(count("tb_savepoint_probe")).isEqualTo(2L);
        assertThat(count("tb_system_change_history")).isZero();
    }

    @Test
    void reloadedSnapshotAndBusinessWriteRollBackTogether() {
        try {
            business.execute(new TransactionCallbackWithoutResult() {
                @Override
                protected void doInTransactionWithoutResult(org.springframework.transaction.TransactionStatus status) {
                    jdbc.update("INSERT INTO tb_savepoint_probe (note) VALUES ('business')");
                    service.recordCreateWithSnapshot(ChangeDoc.SALES_ORDER, 71L, "hong.gd", 1L, "SO-1",
                            () -> snapshot("saved"));
                    throw new IllegalStateException("business failure");
                }
            });
        } catch (IllegalStateException expected) {
            // 업무 실패
        }

        assertThat(count("tb_savepoint_probe")).isZero();
        assertThat(count("tb_system_change_history")).isZero();
    }

    @Test
    void businessRollbackAlsoRollsBackTheHistory() {
        try {
            business.execute(new TransactionCallbackWithoutResult() {
                @Override
                protected void doInTransactionWithoutResult(org.springframework.transaction.TransactionStatus status) {
                    jdbc.update("INSERT INTO tb_savepoint_probe (note) VALUES ('business')");
                    service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong.gd", 1L, "SO-1", snapshot("x"));
                    throw new IllegalStateException("business failure");
                }
            });
        } catch (IllegalStateException expected) {
            // 업무 실패
        }

        assertThat(count("tb_savepoint_probe")).isZero();
        assertThat(count("tb_system_change_history")).isZero();
    }

    @Test
    void successfulRecordsCommitWithTheBusinessWriteAndAreReadBack() throws Exception {
        business.execute(new TransactionCallbackWithoutResult() {
            @Override
            protected void doInTransactionWithoutResult(org.springframework.transaction.TransactionStatus status) {
                jdbc.update("INSERT INTO tb_savepoint_probe (note) VALUES ('business')");
                service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong.gd", 1L, "SO-1", snapshot("first"));
                service.recordUpdate(ChangeDoc.SALES_ORDER, 71L, "hong.gd", 1L, "SO-1", snapshot("first"), snapshot("second"));
                // 내용이 같은 변경은 기록하지 않는다.
                service.recordUpdate(ChangeDoc.SALES_ORDER, 71L, "hong.gd", 1L, "SO-1", snapshot("second"), snapshot("second"));
                service.recordDelete(ChangeDoc.SALES_ORDER, 71L, "hong.gd", 1L, "SO-1", snapshot("second"));
            }
        });

        assertThat(count("tb_system_change_history")).isEqualTo(3L);
        SystemChangeHistorySearchVO search = new SystemChangeHistorySearchVO();
        search.setTenantId(71L);
        search.setDocType("SALES_ORDER");
        search.setDocId(1L);
        ChangeHistoryPage page = service.searchByDocument(search);
        assertThat(page.getTotal()).isEqualTo(3L);
        // 최신순: DELETE, UPDATE, CREATE
        assertThat(page.getItems()).extracting(SystemChangeHistoryRowVO::getActionCd)
                .containsExactly("DELETE", "UPDATE", "CREATE");
        SystemChangeHistoryRowVO created = page.getItems().get(2);
        assertThat(created.getBeforeSnapshot()).isNull();
        assertThat(created.getAfterSnapshot()).contains("\"remark\"").contains("first");
        SystemChangeHistoryRowVO deleted = page.getItems().get(0);
        assertThat(deleted.getAfterSnapshot()).isNull();
        assertThat(deleted.getDocTypeNm()).isEqualTo("수주");
        assertThat(deleted.getChangedBy()).isEqualTo("hong.gd");
        assertThat(deleted.getChangedByNm()).isEqualTo("홍길동");
        assertThat(deleted.getChangedAt()).isNotNull();
    }

    @Test
    void searchesAreTenantScopedAndFilterable() throws Exception {
        service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong.gd", 1L, "SO_100%", snapshot("a"));
        service.recordCreate(ChangeDoc.SALES_ORDER, 72L, "other", 1L, "SO-OTHER", snapshot("b"));

        SystemChangeHistorySearchVO other = new SystemChangeHistorySearchVO();
        other.setTenantId(73L);
        other.setDocType("SALES_ORDER");
        other.setDocId(1L);
        assertThat(service.searchByDocument(other).getTotal()).isZero();

        SystemChangeHistorySearchVO range = new SystemChangeHistorySearchVO();
        range.setTenantId(71L);
        range.setFrom(LocalDate.now().minusDays(1));
        range.setTo(LocalDate.now());
        assertThat(service.search(range).getTotal()).isEqualTo(1L);

        range.setActionCd("DELETE");
        assertThat(service.search(range).getTotal()).isZero();
        range.setActionCd(null);

        // LIKE 와일드카드(%, _)는 문자 그대로 비교한다.
        range.setKeyword("_100%");
        assertThat(service.search(range).getTotal()).isEqualTo(1L);
        range.setKeyword("SO-100");
        assertThat(service.search(range).getTotal()).isZero();
        range.setKeyword("%");
        assertThat(service.search(range).getTotal()).isEqualTo(1L);
        range.setKeyword(null);
        range.setModuleCd("PURCHASE");
        assertThat(service.search(range).getTotal()).isZero();
        assertThat(Collections.singletonList(range.getTenantId())).containsExactly(71L);
    }

    @Test
    void recentUnpagedGroupsByModuleTypeNumberAndChangerButNotAction() throws Exception {
        for (int i = 1; i <= 25; i++) {
            service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "a", (long) i, "SO-" + i, snapshot("created"));
        }
        service.recordUpdate(ChangeDoc.SALES_ORDER, 71L, "a", 1L, "SO-1", snapshot("created"), snapshot("updated"));
        service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "b", 1L, "SO-1", snapshot("other"));
        service.recordCreate(ChangeDoc.PURCHASE_ORDER, 71L, "a", 1L, "SO-1", snapshot("purchase"));
        service.recordCreate(ChangeDoc.SALES_ORDER, 72L, "a", 1L, "SO-1", snapshot("other tenant"));

        SystemChangeHistorySearchVO range = new SystemChangeHistorySearchVO();
        range.setTenantId(71L);
        range.setFrom(LocalDate.now().minusDays(1));
        range.setTo(LocalDate.now());
        range.setUnpaged(true);
        range.setRecentOnly(true);
        ChangeHistoryPage recent = service.search(range);
        assertThat(recent.getTotal()).isEqualTo(27);
        assertThat(recent.getItems()).hasSize(27);
        assertThat(recent.getItems().stream()
                .filter(row -> "SO-1".equals(row.getDocNo()) && "a".equals(row.getChangedBy())
                        && "SALES_ORDER".equals(row.getDocType()))
                .findFirst().get().getActionCd()).isEqualTo("UPDATE");
        range.setRecentOnly(false);
        assertThat(service.search(range).getTotal()).isEqualTo(28);
        assertThat(service.search(range).getItems()).hasSize(28);
        range.setRecentOnly(true);
        range.setActionCd("CREATE");
        assertThat(service.search(range).getItems().stream()
                .filter(row -> "SO-1".equals(row.getDocNo()) && "a".equals(row.getChangedBy())
                        && "SALES_ORDER".equals(row.getDocType()))
                .findFirst().get().getActionCd()).isEqualTo("CREATE");
    }
}
