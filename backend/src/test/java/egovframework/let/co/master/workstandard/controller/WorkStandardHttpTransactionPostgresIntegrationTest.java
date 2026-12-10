package egovframework.let.co.master.workstandard.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.sql.Connection;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;
import javax.sql.DataSource;

import org.apache.ibatis.session.SqlSessionFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mybatis.spring.SqlSessionFactoryBean;
import org.springframework.aop.support.AopUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.test.context.junit.jupiter.SpringExtension;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.EnableTransactionManagement;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.material.domain.repository.MaterialInfoDAO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardAggregateVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardRequestVO;
import egovframework.let.co.master.workstandard.domain.repository.WorkStandardDAOImpl;
import egovframework.let.co.master.workstandard.service.WorkStandardService;
import egovframework.let.co.master.workstandard.service.impl.WorkStandardServiceImpl;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

@ExtendWith(SpringExtension.class)
@ContextConfiguration(classes = WorkStandardHttpTransactionPostgresIntegrationTest.Config.class)
@EnabledIfEnvironmentVariable(named = "WORK_STANDARD_TEST_URL",
        matches = "jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/work_standard_isolated_test")
class WorkStandardHttpTransactionPostgresIntegrationTest {
    private static final String URL_PATTERN =
            "jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/work_standard_isolated_test";
    private static final String SEED = "DATABASE/20261203/20261203_004_seed_work_standard_common_codes.sql";
    private static final String BOM_SEED = "DATABASE/20261207/20261207_001_seed_work_standard_bom_type.sql";
    private static final String[] DETAILS = {"tb_co_work_standard_process_dt", "tb_co_work_standard_formula_dt",
            "tb_co_work_standard_sub_material_dt", "tb_co_work_standard_set_product_dt"};
    private static final String[] DETAIL_IDS = {"process_detail_id", "formula_detail_id",
            "sub_material_detail_id", "set_product_detail_id"};
    private static final long TENANT = 71L;
    private static final long ACTOR = 5L;

    @Configuration
    @EnableTransactionManagement
    static class Config {
        @Bean
        DataSource dataSource() throws Exception {
            String url = System.getenv("WORK_STANDARD_TEST_URL");
            if (url == null || !url.matches(URL_PATTERN)) {
                throw new IllegalStateException("An isolated local test database is required");
            }
            String username = requiredEnvironmentValue("WORK_STANDARD_TEST_USER");
            String password = requiredEnvironmentValue("WORK_STANDARD_TEST_PASSWORD");
            if ("postgres".equalsIgnoreCase(username)) {
                throw new IllegalStateException("A dedicated non-superuser test role is required");
            }
            DriverManagerDataSource source = new DriverManagerDataSource(url, username, password);
            JdbcTemplate jdbc = new JdbcTemplate(source);
            if (!"work_standard_isolated_test".equals(jdbc.queryForObject("SELECT current_database()", String.class))) {
                throw new IllegalStateException("An isolated test database is required");
            }
            if (!username.equalsIgnoreCase(jdbc.queryForObject("SELECT current_user", String.class))) {
                throw new IllegalStateException("The configured isolated test role was not used");
            }
            if (!"127.0.0.1".equals(jdbc.queryForObject("SELECT host(inet_server_addr())", String.class))) {
                throw new IllegalStateException("The PostgreSQL integration test must use a local server");
            }
            Boolean elevatedRole = jdbc.queryForObject(
                    "SELECT rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls "
                            + "FROM pg_roles WHERE rolname = current_user",
                    Boolean.class);
            if (!Boolean.FALSE.equals(elevatedRole)) {
                throw new IllegalStateException("The isolated test role must not have elevated privileges");
            }
            Integer serverExecutionRoles = jdbc.queryForObject(
                    "SELECT count(*) FROM pg_roles r WHERE r.rolname IN "
                            + "('pg_read_server_files', 'pg_write_server_files', 'pg_execute_server_program') "
                            + "AND pg_has_role(current_user, r.oid, 'MEMBER')",
                    Integer.class);
            if (serverExecutionRoles == null || serverExecutionRoles.intValue() != 0) {
                throw new IllegalStateException("The isolated test role must not have server file/program privileges");
            }
            Integer otherDatabaseConnections = jdbc.queryForObject(
                    "SELECT count(*) FROM pg_database d WHERE d.datallowconn "
                            + "AND d.datname <> current_database() "
                            + "AND has_database_privilege(current_user, d.oid, 'CONNECT')",
                    Integer.class);
            if (otherDatabaseConnections == null || otherDatabaseConnections.intValue() != 0) {
                throw new IllegalStateException("The isolated test role must not connect to other databases");
            }
            for (String table : new String[] {"tb_co_work_standard_process_input_dt", "tb_co_work_standard_set_product_dt",
                    "tb_co_work_standard_sub_material_dt", "tb_co_work_standard_formula_dt",
                    "tb_co_work_standard_process_dt", "tb_co_work_standard_hd", "tb_common_code_item",
                    "tb_common_code_group", "tb_process_group_process", "tb_process_group", "tb_process",
                    "tb_material_images", "tb_customer_info", "tb_cls_item", "tb_material_info", "tb_user",
                    "tb_tenant"}) {
                jdbc.execute("DROP TABLE IF EXISTS public." + table + " CASCADE");
            }
            jdbc.execute("DROP FUNCTION IF EXISTS public.work_standard_test_fail_insert() CASCADE");
            jdbc.execute("DROP FUNCTION IF EXISTS public.work_standard_test_fail_delete() CASCADE");
            jdbc.execute("CREATE TABLE tb_tenant (tenant_id bigint PRIMARY KEY, use_at char(1))");
            jdbc.execute("CREATE TABLE tb_user (user_id bigint PRIMARY KEY, tenant_id bigint, user_nm text, use_at char(1))");
            jdbc.execute("CREATE TABLE tb_material_info (material_id bigint PRIMARY KEY, tenant_id bigint, "
                    + "material_code text, material_name text, material_eng_name text, material_model_name text, "
                    + "material_spec text, material_weight numeric, pkg_weight numeric, pkg_qty numeric, unit text, "
                    + "material_type_code text, customer_code text, safe_invoice numeric, accounting_code text, "
                    + "warehouse_code text, drawing text, etc text, part_no text, manufactory text, mat_cata_type text, "
                    + "location text, material_spec2 text, item_type text, search_item_name text, material_quality text, "
                    + "item_barcode text, material_no text, delete_status char(1), deleted_at timestamp, created_by bigint, "
                    + "created_at timestamp, updated_by bigint, updated_at timestamp, material_kind text, store_method text, "
                    + "expiryed_status text, expiryed_count integer, kfda_report_no text, item_cls_id bigint, "
                    + "parent_material_id bigint, use_at char(1), parent_at char(1), UNIQUE(material_id, tenant_id))");
            jdbc.execute("CREATE TABLE tb_customer_info (tenant_id bigint, customer_code text, customer_name text)");
            jdbc.execute("CREATE TABLE tb_material_images (tenant_id bigint, material_id bigint)");
            jdbc.execute("CREATE TABLE tb_cls_item (tenant_id bigint, item_cls_id bigint, upper_item_cls_id bigint, item_cls_nm text)");
            jdbc.execute("CREATE TABLE tb_process_group (group_id bigint PRIMARY KEY, tenant_id bigint, name text, inactive boolean)");
            jdbc.execute("CREATE TABLE tb_process (process_id bigint PRIMARY KEY, tenant_id bigint, name text, inactive boolean)");
            jdbc.execute("CREATE TABLE tb_process_group_process (map_id bigint PRIMARY KEY, tenant_id bigint, group_id bigint, process_id bigint, sort_seq integer)");
            jdbc.execute("CREATE TABLE tb_common_code_group (common_code_group_id bigserial PRIMARY KEY, tenant_id bigint, "
                    + "group_code text, group_nm text, group_dc text, sort_order integer, use_at char(1), "
                    + "parent_group_id bigint, UNIQUE(tenant_id, group_code))");
            jdbc.execute("CREATE TABLE tb_common_code_item (common_code_item_id bigserial PRIMARY KEY, tenant_id bigint, "
                    + "group_id bigint, item_code text, item_nm text, item_dc text, sort_order integer, use_at char(1), "
                    + "parent_item_id bigint, UNIQUE(group_id, item_code))");
            executeScript(source, "DATABASE/20261203/20261203_004_create_work_standard_schema.sql", null);
            executeScript(source, "DATABASE/20261203/20261203_006_extend_work_standard_formula_and_number.sql", null);
            executeScript(source, "DATABASE/20261204/20261204_004_add_work_standard_revision_columns.sql", null);
            executeScript(source, "DATABASE/20261204/20261204_008_create_work_standard_process_input.sql", null);
            jdbc.execute("ALTER TABLE tb_co_work_standard_formula_dt ADD COLUMN content_weight numeric");
            jdbc.execute("CREATE FUNCTION work_standard_test_fail_insert() RETURNS trigger AS $f$ BEGIN "
                    + "IF NEW.remark = 'FAIL_FINAL' THEN RAISE EXCEPTION 'forced final detail failure'; END IF; "
                    + "RETURN NEW; END; $f$ LANGUAGE plpgsql");
            jdbc.execute("CREATE TRIGGER work_standard_test_fail_insert BEFORE INSERT ON tb_co_work_standard_set_product_dt "
                    + "FOR EACH ROW EXECUTE FUNCTION work_standard_test_fail_insert()");
            jdbc.execute("CREATE FUNCTION work_standard_test_fail_delete() RETURNS trigger AS $f$ BEGIN "
                    + "IF OLD.change_type_code = 'PROCESS_CHANGE' THEN RAISE EXCEPTION 'forced header delete failure'; END IF; "
                    + "RETURN OLD; END; $f$ LANGUAGE plpgsql");
            jdbc.execute("CREATE TRIGGER work_standard_test_fail_delete BEFORE DELETE ON tb_co_work_standard_hd "
                    + "FOR EACH ROW EXECUTE FUNCTION work_standard_test_fail_delete()");
            return source;
        }

        private static String requiredEnvironmentValue(String name) {
            String value = System.getenv(name);
            if (value == null || value.trim().isEmpty()) {
                throw new IllegalStateException("Required isolated database environment variable is missing: " + name);
            }
            return value;
        }

        @Bean PlatformTransactionManager transactionManager(DataSource source) {
            return new DataSourceTransactionManager(source);
        }

        @Bean(name = "sqlSession") SqlSessionFactory sqlSessionFactory(DataSource source) throws Exception {
            SqlSessionFactoryBean factory = new SqlSessionFactoryBean();
            factory.setDataSource(source);
            factory.setConfigLocation(new ClassPathResource("egovframework/mapper/config/mapper-config.xml"));
            factory.setMapperLocations(
                    new ClassPathResource("egovframework/mapper/let/co/master/workstandard/WorkStandard_SQL_postgresql.xml"),
                    new ClassPathResource("egovframework/mapper/let/co/master/material/MaterialInfo_SQL_postgresql.xml"));
            return factory.getObject();
        }

        @Bean WorkStandardDAOImpl workStandardDAO(SqlSessionFactory factory) {
            WorkStandardDAOImpl dao = new WorkStandardDAOImpl();
            dao.setSqlSessionFactory(factory);
            return dao;
        }

        @Bean MaterialInfoDAO materialInfoDAO(SqlSessionFactory factory) {
            MaterialInfoDAO dao = new MaterialInfoDAO();
            dao.setSqlSessionFactory(factory);
            return dao;
        }

        @Bean org.egovframe.rte.fdl.cmmn.trace.LeaveaTrace leaveaTrace() {
            return mock(org.egovframe.rte.fdl.cmmn.trace.LeaveaTrace.class);
        }

        @Bean IdSequenceService idSequenceService() throws Exception {
            IdSequenceService sequenceService = mock(IdSequenceService.class);
            AtomicLong sequence = new AtomicLong();
            org.mockito.Mockito.when(sequenceService.nextValue(
                    org.mockito.ArgumentMatchers.anyString(),
                    org.mockito.ArgumentMatchers.anyString(),
                    org.mockito.ArgumentMatchers.anyString()))
                    .thenAnswer(invocation -> Long.valueOf(sequence.incrementAndGet()));
            return sequenceService;
        }

        @Bean WorkStandardService workStandardService(
                WorkStandardDAOImpl dao, MaterialInfoDAO materialDAO, IdSequenceService sequenceService) {
            return new WorkStandardServiceImpl(
                    dao, materialDAO, mock(SystemChangeHistoryService.class), sequenceService,
                    mock(SystemPolicyService.class));
        }
    }

    @Autowired private WorkStandardService service;
    @Autowired private DataSource source;
    private JdbcTemplate jdbc;

    @BeforeEach
    void setUp() throws Exception {
        jdbc = new JdbcTemplate(source);
        jdbc.execute("TRUNCATE tb_co_work_standard_process_input_dt, tb_co_work_standard_set_product_dt, tb_co_work_standard_sub_material_dt, "
                + "tb_co_work_standard_formula_dt, tb_co_work_standard_process_dt, tb_co_work_standard_hd, "
                + "tb_common_code_item, tb_common_code_group, tb_process_group_process, tb_process_group, "
                + "tb_process, tb_material_info, tb_user, tb_tenant RESTART IDENTITY CASCADE");
        jdbc.update("INSERT INTO tb_tenant VALUES (71, 'Y'), (72, 'Y')");
        jdbc.update("INSERT INTO tb_user VALUES (5, 71, 'test', 'Y'), (6, 72, 'test', 'Y')");
        jdbc.update("INSERT INTO tb_material_info (material_id, tenant_id, material_code, material_name, unit, "
                + "delete_status, use_at, parent_at, parent_material_id) VALUES "
                + "(10,71,'M10','single','kg','N','Y','N',NULL), "
                + "(11,71,'M11','ingredient','kg','N','Y','N',NULL), "
                + "(12,71,'M12','group','kg','N','Y','Y',NULL), "
                + "(13,71,'M13','child','kg','N','Y','N',12), "
                + "(20,72,'M20','other','kg','N','Y','N',NULL)");
        jdbc.update("INSERT INTO tb_process_group VALUES (1,71,'group',false)");
        jdbc.update("INSERT INTO tb_process VALUES (1,71,'process',false)");
        jdbc.update("INSERT INTO tb_process_group_process VALUES (1,71,1,1,1)");
        for (long tenant : new long[] {71L, 72L}) {
            jdbc.update("INSERT INTO tb_common_code_group (tenant_id,group_code,group_nm,sort_order,use_at) "
                    + "VALUES (?, 'CHANGE_MODULE','module',0,'Y')", tenant);
            jdbc.update("INSERT INTO tb_common_code_group (tenant_id,group_code,group_nm,sort_order,use_at,parent_group_id) "
                    + "SELECT ?, 'CHANGE_DOC_TYPE','document',0,'Y',common_code_group_id "
                    + "FROM tb_common_code_group WHERE tenant_id=? AND group_code='CHANGE_MODULE'", tenant, tenant);
            jdbc.update("INSERT INTO tb_common_code_item (tenant_id,group_id,item_code,item_nm,sort_order,use_at) "
                    + "SELECT ?,common_code_group_id,'COMMON','기준정보',40,'Y' FROM tb_common_code_group "
                    + "WHERE tenant_id=? AND group_code='CHANGE_MODULE'", tenant, tenant);
        }
    }

    private static void executeScript(DataSource source, String path, Long tenant) throws Exception {
        String sql = new String(Files.readAllBytes(Paths.get(path)), StandardCharsets.UTF_8);
        if (tenant != null) {
            sql = sql.replace(":'target_tenant_id'", "'" + tenant + "'");
        }
        try (Connection connection = source.getConnection(); Statement statement = connection.createStatement()) {
            statement.execute(sql);
        }
    }

    private void seed(long tenant) throws Exception {
        executeScript(source, SEED, tenant);
        executeScript(source, BOM_SEED, tenant);
    }

    @Test
    void updatePreservesUnchangedDetailAuditAndReordersChangedRows() throws Exception {
        seed(TENANT);
        WorkStandardRequestVO payload = request(10L, "original", 2);
        WorkStandardAggregateVO created = service.createWorkStandard(TENANT, ACTOR, payload);
        long id = created.getHeader().getWorkStandardId();
        for (String table : DETAILS) {
            jdbc.update("UPDATE " + table + " SET updated_at = timestamp '2000-01-01 00:00:00', updated_by = 6 "
                    + "WHERE work_standard_id=?", id);
        }
        @SuppressWarnings("unchecked")
        List<java.util.Map<String, Object>>[] originalRows = new List[DETAILS.length];
        for (int i = 0; i < DETAILS.length; i++) {
            originalRows[i] = jdbc.queryForList("SELECT " + DETAIL_IDS[i]
                    + " AS id, xmin::text AS row_version, updated_at, updated_by FROM " + DETAILS[i]
                    + " WHERE work_standard_id=? ORDER BY sort_seq", id);
        }
        WorkStandardAggregateVO before = service.getWorkStandard(TENANT, id);
        for (int i = 0; i < 2; i++) {
            payload.getProcessRows().get(i).setProcessDetailId(before.getProcessRows().get(i).getProcessDetailId());
            payload.getFormulaRows().get(i).setFormulaDetailId(before.getFormulaRows().get(i).getFormulaDetailId());
            payload.getSubMaterialRows().get(i).setSubMaterialDetailId(before.getSubMaterialRows().get(i).getSubMaterialDetailId());
            payload.getSetProductRows().get(i).setSetProductDetailId(before.getSetProductRows().get(i).getSetProductDetailId());
        }
        payload.setExpectedUpdatedAt(before.getHeader().getUpdatedAt());
        payload.setManagementNo("header-only");
        WorkStandardAggregateVO saved = service.updateWorkStandard(TENANT, ACTOR, id, payload);
        for (int i = 0; i < DETAILS.length; i++) {
            assertThat(jdbc.queryForList("SELECT " + DETAIL_IDS[i]
                    + " AS id, xmin::text AS row_version, updated_at, updated_by FROM " + DETAILS[i]
                    + " WHERE work_standard_id=? ORDER BY sort_seq", id)).isEqualTo(originalRows[i]);
        }

        payload.setExpectedUpdatedAt(saved.getHeader().getUpdatedAt());
        payload.getProcessRows().get(0).setDescription("changed");
        payload.getFormulaRows().get(0).setInputOrder("changed");
        payload.getSubMaterialRows().get(0).setConsumeProcess("changed");
        payload.getSetProductRows().get(0).setRemark("changed");
        saved = service.updateWorkStandard(TENANT, ACTOR, id, payload);
        for (int i = 0; i < DETAILS.length; i++) {
            assertThat(jdbc.queryForMap("SELECT " + DETAIL_IDS[i]
                    + " AS id, xmin::text AS row_version, updated_at, updated_by FROM " + DETAILS[i]
                    + " WHERE work_standard_id=? AND sort_seq=2", id)).isEqualTo(originalRows[i].get(1));
            assertThat(jdbc.queryForObject("SELECT count(*) FROM " + DETAILS[i]
                    + " WHERE work_standard_id=? AND sort_seq=1 AND updated_by=5"
                    + " AND updated_at<>timestamp '2000-01-01 00:00:00'", Integer.class, id)).isEqualTo(1);
        }

        payload.setExpectedUpdatedAt(saved.getHeader().getUpdatedAt());
        Collections.swap(payload.getProcessRows(), 0, 1);
        Collections.swap(payload.getFormulaRows(), 0, 1);
        Collections.swap(payload.getSubMaterialRows(), 0, 1);
        Collections.swap(payload.getSetProductRows(), 0, 1);
        saved = service.updateWorkStandard(TENANT, ACTOR, id, payload);
        assertThat(saved.getProcessRows()).extracting("description").containsExactly("p2", "changed");
        assertThat(saved.getFormulaRows()).extracting("inputOrder").containsExactly("가2", "changed");
        assertThat(saved.getSubMaterialRows()).extracting("consumeProcess").containsExactly("s2", "changed");
        assertThat(saved.getSetProductRows()).extracting("remark").containsExactly("set2", "changed");
    }

    @Test
    void createRoundTripsAndUpdateReplacesAndClearsAllDetails() throws Exception {
        seed(TENANT);
        assertThat(AopUtils.isAopProxy(service)).isTrue();
        WorkStandardAggregateVO created = service.createWorkStandard(TENANT, ACTOR, request(10L, "original", 2));
        long id = created.getHeader().getWorkStandardId();
        WorkStandardAggregateVO read = service.getWorkStandard(TENANT, id);
        String generatedNo = read.getHeader().getWorkStandardNo();
        assertThat(generatedNo).matches("WS-\\d{8}-\\d{4}");
        assertThat(read.getHeader().getManagementNo()).isEqualTo("original");
        assertThat(read.getProcessRows()).extracting("description").containsExactly("p1", "p2");
        assertThat(read.getFormulaRows()).extracting("inputOrder").containsExactly("가1", "가2");
        assertThat(read.getSubMaterialRows()).extracting("consumeProcess").containsExactly("s1", "s2");
        assertThat(read.getSetProductRows()).extracting("remark").containsExactly("set1", "set2");
        for (String table : DETAILS) assertThat(count(table, id)).isEqualTo(2);
        @SuppressWarnings("unchecked")
        List<Long>[] originalIds = new List[DETAILS.length];
        for (int i = 0; i < DETAILS.length; i++) {
            originalIds[i] = jdbc.queryForList("SELECT " + DETAIL_IDS[i] + " FROM " + DETAILS[i]
                    + " WHERE work_standard_id=? ORDER BY sort_seq", Long.class, id);
        }
        @SuppressWarnings("unchecked")
        List<java.util.Map<String, Object>>[] originalAudit = new List[DETAILS.length];
        for (int i = 0; i < DETAILS.length; i++) {
            originalAudit[i] = jdbc.queryForList("SELECT " + DETAIL_IDS[i]
                    + " AS detail_id, created_at, created_by, updated_at FROM " + DETAILS[i]
                    + " WHERE work_standard_id=? ORDER BY sort_seq", id);
        }

        WorkStandardRequestVO replacement = request(10L, "replacement", 1);
        replacement.setExpectedUpdatedAt(read.getHeader().getUpdatedAt());
        replacement.getProcessRows().get(0).setProcessDetailId(originalIds[0].get(0));
        replacement.getFormulaRows().get(0).setFormulaDetailId(originalIds[1].get(0));
        replacement.getSubMaterialRows().get(0).setSubMaterialDetailId(originalIds[2].get(0));
        replacement.getSetProductRows().get(0).setSetProductDetailId(originalIds[3].get(0));
        replacement.getProcessRows().get(0).setDescription("new");
        replacement.getFormulaRows().get(0).setInputOrder("새순서");
        replacement.getSubMaterialRows().get(0).setConsumeProcess("new");
        replacement.getSetProductRows().get(0).setRemark("new");
        WorkStandardAggregateVO updated = service.updateWorkStandard(TENANT, ACTOR, id, replacement);
        for (int i = 0; i < DETAILS.length; i++) {
            assertThat(count(DETAILS[i], id)).isEqualTo(1);
            assertThat(jdbc.queryForList("SELECT " + DETAIL_IDS[i] + " FROM " + DETAILS[i]
                    + " WHERE work_standard_id=?", Long.class, id)).containsExactly(originalIds[i].get(0));
            java.util.Map<String, Object> updatedAudit = jdbc.queryForMap("SELECT " + DETAIL_IDS[i]
                    + " AS detail_id, created_at, created_by, updated_at, updated_by FROM " + DETAILS[i]
                    + " WHERE work_standard_id=?", id);
            assertThat(updatedAudit.get("detail_id")).isEqualTo(originalAudit[i].get(0).get("detail_id"));
            assertThat(updatedAudit.get("created_at")).isEqualTo(originalAudit[i].get(0).get("created_at"));
            assertThat(updatedAudit.get("created_by")).isEqualTo(originalAudit[i].get(0).get("created_by"));
            assertThat(updatedAudit.get("updated_at")).isNotEqualTo(originalAudit[i].get(0).get("updated_at"));
            assertThat(updatedAudit.get("updated_by")).isEqualTo(ACTOR);
        }
        assertThat(updated.getProcessRows()).extracting("description").containsExactly("new");
        assertThat(updated.getFormulaRows()).extracting("inputOrder").containsExactly("새순서");
        assertThat(updated.getSubMaterialRows()).extracting("consumeProcess").containsExactly("new");
        assertThat(updated.getSetProductRows()).extracting("remark").containsExactly("new");
        replacement.setExpectedUpdatedAt(read.getHeader().getUpdatedAt().minusSeconds(1));
        replacement.setManagementNo("stale");
        assertStatus(HttpStatus.CONFLICT, () -> service.updateWorkStandard(TENANT, ACTOR, id, replacement));
        WorkStandardAggregateVO afterStale = service.getWorkStandard(TENANT, id);
        assertThat(afterStale.getHeader().getWorkStandardNo()).isEqualTo(generatedNo);
        assertThat(afterStale.getHeader().getManagementNo()).isEqualTo("replacement");
        assertThat(afterStale.getHeader().getUpdatedAt()).isEqualTo(updated.getHeader().getUpdatedAt());
        assertThat(afterStale.getProcessRows()).extracting("description").containsExactly("new");
        assertThat(afterStale.getFormulaRows()).extracting("inputOrder").containsExactly("새순서");
        assertThat(afterStale.getSubMaterialRows()).extracting("consumeProcess").containsExactly("new");
        assertThat(afterStale.getSetProductRows()).extracting("remark").containsExactly("new");
        for (String table : DETAILS) assertThat(count(table, id)).isEqualTo(1);

        WorkStandardRequestVO empty = request(10L, "empty", 0);
        // 배합비는 합계 100%가 필수라 한 행(100%)만 남기고 나머지 상세는 모두 비운다.
        empty.setFormulaRows(request(10L, "empty", 1).getFormulaRows());
        empty.setExpectedUpdatedAt(updated.getHeader().getUpdatedAt());
        service.updateWorkStandard(TENANT, ACTOR, id, empty);
        for (String table : DETAILS) {
            assertThat(count(table, id)).isEqualTo(table.contains("formula_dt") ? 1 : 0);
        }
        WorkStandardAggregateVO cleared = service.getWorkStandard(TENANT, id);
        assertThat(cleared.getProcessRows()).isEmpty();
        assertThat(cleared.getFormulaRows()).hasSize(1);
        assertThat(cleared.getSubMaterialRows()).isEmpty();
        assertThat(cleared.getSetProductRows()).isEmpty();
    }

    @Test
    void processInputLinksRoundTripSurviveUnchangedResaveAndAreCopiedByRevision() throws Exception {
        seed(TENANT);
        WorkStandardRequestVO create = request(10L, "links", 2);
        create.getFormulaRows().get(0).setClientKey("f1");
        create.getFormulaRows().get(1).setClientKey("f2");
        create.getProcessRows().get(0).setInputFormulaKeys(Arrays.asList("f2", "f1"));
        WorkStandardAggregateVO created = service.createWorkStandard(TENANT, ACTOR, create);
        long id = created.getHeader().getWorkStandardId();
        List<Long> processIds = jdbc.queryForList("SELECT process_detail_id FROM tb_co_work_standard_process_dt "
                + "WHERE work_standard_id=? ORDER BY sort_seq", Long.class, id);
        List<Long> formulaIds = jdbc.queryForList("SELECT formula_detail_id FROM tb_co_work_standard_formula_dt "
                + "WHERE work_standard_id=? ORDER BY sort_seq", Long.class, id);
        WorkStandardAggregateVO read = service.getWorkStandard(TENANT, id);
        assertThat(read.getProcessRows().get(0).getInputFormulaDetailIds())
                .containsExactly(formulaIds.get(1), formulaIds.get(0));
        assertThat(read.getProcessRows().get(0).getInputMaterials()).isEqualTo("가2 > 가1");
        assertThat(read.getProcessRows().get(1).getInputFormulaDetailIds()).isEmpty();
        assertThat(read.getProcessRows().get(1).getInputMaterials()).isEmpty();

        // 제거된 컬럼의 기존(레거시) 값은 저장 후에도 남아야 한다.
        jdbc.update("UPDATE tb_co_work_standard_process_dt SET place='legacy-place', box='legacy-box' "
                + "WHERE process_detail_id=?", processIds.get(0));
        WorkStandardRequestVO resave = request(10L, "links", 2);
        resave.setExpectedUpdatedAt(read.getHeader().getUpdatedAt());
        for (int i = 0; i < 2; i++) {
            resave.getProcessRows().get(i).setProcessDetailId(processIds.get(i));
            resave.getFormulaRows().get(i).setFormulaDetailId(formulaIds.get(i));
            resave.getFormulaRows().get(i).setClientKey(String.valueOf(formulaIds.get(i)));
        }
        resave.getProcessRows().get(0).setInputFormulaKeys(Arrays.asList(
                String.valueOf(formulaIds.get(1)), String.valueOf(formulaIds.get(0))));
        service.updateWorkStandard(TENANT, ACTOR, id, resave);
        assertThat(jdbc.queryForList("SELECT formula_detail_id FROM tb_co_work_standard_process_input_dt "
                + "WHERE work_standard_id=? ORDER BY process_detail_id, sort_seq", Long.class, id))
                .containsExactly(formulaIds.get(1), formulaIds.get(0));
        assertThat(jdbc.queryForMap("SELECT place, box FROM tb_co_work_standard_process_dt "
                + "WHERE process_detail_id=?", processIds.get(0)))
                .containsEntry("place", "legacy-place").containsEntry("box", "legacy-box");

        // 버전 갱신: 새 리비전의 새 ID로 연결이 복사되고 이전 리비전의 연결은 그대로다.
        WorkStandardAggregateVO current = service.getWorkStandard(TENANT, id);
        WorkStandardRequestVO revision = revision(current, "links-rev");
        revision.setProcessRows(request(10L, "x", 2).getProcessRows());
        revision.setFormulaRows(request(10L, "x", 2).getFormulaRows());
        revision.getFormulaRows().get(0).setClientKey("a");
        revision.getFormulaRows().get(1).setClientKey("b");
        revision.getProcessRows().get(1).setInputFormulaKeys(Arrays.asList("a", "b"));
        WorkStandardAggregateVO revised = service.reviseWorkStandard(TENANT, ACTOR, id, revision);
        long revisedId = revised.getHeader().getWorkStandardId();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_co_work_standard_process_input_dt "
                + "WHERE work_standard_id=?", Integer.class, id)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_co_work_standard_process_input_dt "
                + "WHERE work_standard_id=?", Integer.class, revisedId)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_co_work_standard_process_input_dt l "
                + "JOIN tb_co_work_standard_process_dt p ON p.process_detail_id=l.process_detail_id "
                + "JOIN tb_co_work_standard_formula_dt f ON f.formula_detail_id=l.formula_detail_id "
                + "WHERE l.work_standard_id=? AND p.work_standard_id=l.work_standard_id "
                + "AND f.work_standard_id=l.work_standard_id", Integer.class, revisedId)).isEqualTo(2);
        assertThat(revised.getProcessRows().get(1).getInputMaterials()).isEqualTo("가1 > 가2");
        assertThat(service.getWorkStandard(TENANT, id).getProcessRows().get(0).getInputFormulaDetailIds())
                .containsExactly(formulaIds.get(1), formulaIds.get(0));

        // 연결을 먼저 지우므로 연결된 행을 포함한 삭제도 FK 위반 없이 끝난다.
        WorkStandardAggregateVO latest = service.getWorkStandard(TENANT, revisedId);
        WorkStandardRequestVO clear = request(10L, "links-clear", 0);
        clear.setExpectedUpdatedAt(latest.getHeader().getUpdatedAt());
        service.updateWorkStandard(TENANT, ACTOR, revisedId, clear);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_co_work_standard_process_input_dt "
                + "WHERE work_standard_id=?", Integer.class, revisedId)).isZero();
        service.deleteWorkStandard(TENANT, ACTOR, revisedId);
    }

    @Test
    void processInputLinksFollowNewPositionsAfterReorder() throws Exception {
        seed(TENANT);
        WorkStandardRequestVO create = request(10L, "reorder", 4);
        for (int i = 0; i < 4; i++) {
            create.getFormulaRows().get(i).setClientKey("f" + (i + 1));
        }
        create.getProcessRows().get(0).setInputFormulaKeys(Collections.singletonList("f1"));
        create.getProcessRows().get(1).setInputFormulaKeys(Arrays.asList("f4", "f2"));
        long id = service.createWorkStandard(TENANT, ACTOR, create).getHeader().getWorkStandardId();
        WorkStandardAggregateVO read = service.getWorkStandard(TENANT, id);

        WorkStandardRequestVO reordered = request(10L, "reorder", 4);
        reordered.setExpectedUpdatedAt(read.getHeader().getUpdatedAt());
        java.util.List<WorkStandardRequestVO.ProcessRow> processes = new java.util.ArrayList<WorkStandardRequestVO.ProcessRow>();
        java.util.List<WorkStandardRequestVO.FormulaRow> formulas = new java.util.ArrayList<WorkStandardRequestVO.FormulaRow>();
        for (int i = 3; i >= 0; i--) {
            WorkStandardRequestVO.ProcessRow process = reordered.getProcessRows().get(i);
            process.setProcessDetailId(read.getProcessRows().get(i).getProcessDetailId());
            processes.add(process);
            WorkStandardRequestVO.FormulaRow formula = reordered.getFormulaRows().get(i);
            Long formulaId = read.getFormulaRows().get(i).getFormulaDetailId();
            formula.setFormulaDetailId(formulaId);
            formula.setClientKey(String.valueOf(formulaId));
            formulas.add(formula);
        }
        // 이전 p1 -> 가1, 이전 p2 -> 가4, 가2 (이제 3번째·2번째 위치)
        processes.get(3).setInputFormulaKeys(Collections.singletonList(
                String.valueOf(read.getFormulaRows().get(0).getFormulaDetailId())));
        processes.get(2).setInputFormulaKeys(Arrays.asList(
                String.valueOf(read.getFormulaRows().get(3).getFormulaDetailId()),
                String.valueOf(read.getFormulaRows().get(1).getFormulaDetailId())));
        reordered.setProcessRows(processes);
        reordered.setFormulaRows(formulas);
        WorkStandardAggregateVO updated = service.updateWorkStandard(TENANT, ACTOR, id, reordered);

        assertThat(updated.getProcessRows()).extracting("description").containsExactly("p4", "p3", "p2", "p1");
        assertThat(updated.getProcessRows()).extracting("inputMaterials")
                .containsExactly("", "", "가4 > 가2", "가1");
    }

    @Test
    void lateFinalDetailFailureRollsBackHeaderAndAllEarlierDetails() throws Exception {
        seed(TENANT);
        WorkStandardRequestVO payload = request(10L, "rollback", 1);
        payload.getSetProductRows().get(0).setRemark("FAIL_FINAL");
        assertThat(AopUtils.isAopProxy(service)).isTrue();
        assertThatThrownBy(() -> service.createWorkStandard(TENANT, ACTOR, payload))
                .hasStackTraceContaining("forced final detail failure");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_co_work_standard_hd", Integer.class)).isZero();
        for (String table : DETAILS) {
            assertThat(jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class)).isZero();
        }
    }

    @Test
    void reviseWorkStandard_failureRollsBackNewRevision() throws Exception {
        seed(TENANT);
        WorkStandardAggregateVO base = service.createWorkStandard(TENANT, ACTOR, request(10L, "base", 1));
        long baseId = base.getHeader().getWorkStandardId();
        java.util.Map<String, Object> baseRowBefore = jdbc.queryForMap(
                "SELECT apply_end_dt, updated_at FROM tb_co_work_standard_hd WHERE work_standard_id=?", baseId);

        WorkStandardRequestVO failing = revision(base, "rev-fail");
        failing.getSetProductRows().get(0).setRemark("FAIL_FINAL");
        assertThatThrownBy(() -> service.reviseWorkStandard(TENANT, ACTOR, baseId, failing))
                .hasStackTraceContaining("forced final detail failure");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_co_work_standard_hd", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForMap("SELECT apply_end_dt, updated_at FROM tb_co_work_standard_hd "
                + "WHERE work_standard_id=?", baseId)).isEqualTo(baseRowBefore);
        for (String table : DETAILS) {
            assertThat(jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class)).isEqualTo(1);
        }

        WorkStandardAggregateVO revised = service.reviseWorkStandard(TENANT, ACTOR, baseId, revision(base, "rev-ok"));
        long revisedId = revised.getHeader().getWorkStandardId();
        assertThat(revised.getHeader().getRevision()).isEqualTo((short) 2);
        assertThat(revised.getHeader().getChangeReason()).isEqualTo("배합비 조정");
        assertThat(revised.getHeader().getManagementNo()).isEqualTo("rev-ok");
        assertThat(revised.getHeader().getWorkStandardNo()).isNotEqualTo(base.getHeader().getWorkStandardNo());
        for (String table : DETAILS) {
            assertThat(count(table, revisedId)).isEqualTo(1);
            assertThat(count(table, baseId)).isEqualTo(1);
        }
        assertThat(jdbc.queryForObject("SELECT apply_end_dt FROM tb_co_work_standard_hd WHERE work_standard_id=?",
                LocalDate.class, baseId)).isEqualTo(LocalDate.of(2026, 12, 31));
        egovframework.let.co.master.workstandard.domain.model.WorkStandardSearchCondition latestOnly =
                new egovframework.let.co.master.workstandard.domain.model.WorkStandardSearchCondition();
        latestOnly.setLatestOnly(Boolean.TRUE);
        assertThat(service.listWorkStandards(TENANT, latestOnly)).extracting("workStandardId")
                .containsExactly(revisedId);
        WorkStandardAggregateVO staleBase = service.getWorkStandard(TENANT, baseId);
        WorkStandardRequestVO fromOld = revision(staleBase, "rev-old");
        assertStatus(HttpStatus.CONFLICT, () -> service.reviseWorkStandard(TENANT, ACTOR, baseId, fromOld));
        assertStatus(HttpStatus.CONFLICT, () -> service.createWorkStandard(TENANT, ACTOR, request(10L, "dup", 1)));
    }

    private static WorkStandardRequestVO revision(WorkStandardAggregateVO base, String management) {
        WorkStandardRequestVO revision = request(base.getHeader().getMaterialId(), management, 1);
        revision.setChangeType("FORMULA_CHANGE");
        revision.setChangeReason("배합비 조정");
        revision.setApplyStartDt(LocalDate.of(2027, 1, 1));
        revision.setExpectedUpdatedAt(base.getHeader().getUpdatedAt());
        return revision;
    }

    @Test
    void tenantIsolationGroupConflictAndDeleteAreAtomic() throws Exception {
        seed(TENANT);
        WorkStandardAggregateVO group = service.createWorkStandard(TENANT, ACTOR, request(12L, "group", 1));
        WorkStandardRequestVO childRequest = request(13L, "child", 1);
        childRequest.setFormulaRows(Collections.emptyList());
        WorkStandardAggregateVO child = service.createWorkStandard(TENANT, ACTOR, childRequest);
        long groupId = group.getHeader().getWorkStandardId();
        assertThat(child.getGroupSource().getWorkStandardId()).isEqualTo(groupId);
        assertStatus(HttpStatus.NOT_FOUND, () -> service.getWorkStandard(72L, groupId));
        WorkStandardRequestVO foreign = request(12L, "foreign", 1);
        foreign.setExpectedUpdatedAt(group.getHeader().getUpdatedAt());
        assertStatus(HttpStatus.NOT_FOUND, () -> service.updateWorkStandard(72L, 6L, groupId, foreign));
        assertStatus(HttpStatus.NOT_FOUND, () -> service.deleteWorkStandard(72L, 6L, groupId));
        assertStatus(HttpStatus.CONFLICT, () -> service.deleteWorkStandard(TENANT, ACTOR, groupId));
        for (String table : DETAILS) assertThat(count(table, groupId)).isEqualTo(1);

        service.deleteWorkStandard(TENANT, ACTOR, child.getHeader().getWorkStandardId());
        WorkStandardRequestVO fail = request(12L, "FAIL_DELETE", 1);
        fail.setChangeType("PROCESS_CHANGE");
        fail.setExpectedUpdatedAt(group.getHeader().getUpdatedAt());
        service.updateWorkStandard(TENANT, ACTOR, groupId, fail);
        assertThatThrownBy(() -> service.deleteWorkStandard(TENANT, ACTOR, groupId))
                .hasStackTraceContaining("forced header delete failure");
        assertThat(service.getWorkStandard(TENANT, groupId).getHeader().getChangeTypeCode())
                .isEqualTo("PROCESS_CHANGE");
        assertThat(service.getWorkStandard(TENANT, groupId).getHeader().getWorkStandardNo())
                .isEqualTo(group.getHeader().getWorkStandardNo());
        for (String table : DETAILS) assertThat(count(table, groupId)).isEqualTo(1);
        WorkStandardAggregateVO beforeDelete = service.getWorkStandard(TENANT, groupId);
        WorkStandardRequestVO ok = request(12L, "delete", 1);
        ok.setExpectedUpdatedAt(beforeDelete.getHeader().getUpdatedAt());
        service.updateWorkStandard(TENANT, ACTOR, groupId, ok);
        service.deleteWorkStandard(TENANT, ACTOR, groupId);
        assertStatus(HttpStatus.NOT_FOUND, () -> service.getWorkStandard(TENANT, groupId));
        for (String table : DETAILS) assertThat(count(table, groupId)).isZero();
    }

    @Test
    void actualSeedParentsHistoryCodePerTenantAndFailsAtomicallyForMissingHierarchy() throws Exception {
        jdbc.update("DELETE FROM tb_common_code_item WHERE tenant_id=72 AND item_code='COMMON'");
        assertThatThrownBy(() -> seed(TENANT)).hasStackTraceContaining("Missing or incompatible");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_common_code_group "
                + "WHERE group_code='WORK_STANDARD_CHANGE_TYPE'", Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_common_code_item "
                + "WHERE item_code IN ('WORK_STANDARD','NEW','FORMULA_CHANGE','PROCESS_CHANGE',"
                + "'QUALITY_ANALYSIS_SPEC_CHANGE')", Integer.class)).isZero();
        jdbc.update("INSERT INTO tb_common_code_item (tenant_id,group_id,item_code,item_nm,sort_order,use_at) "
                + "SELECT 72,common_code_group_id,'COMMON','기준정보',40,'Y' FROM tb_common_code_group "
                + "WHERE tenant_id=72 AND group_code='CHANGE_MODULE'");
        seed(TENANT);
        seed(72L);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_common_code_item doc "
                + "JOIN tb_common_code_group dg ON dg.common_code_group_id=doc.group_id "
                + "JOIN tb_common_code_item module ON module.common_code_item_id=doc.parent_item_id "
                + "JOIN tb_common_code_group mg ON mg.common_code_group_id=module.group_id "
                + "WHERE dg.group_code='CHANGE_DOC_TYPE' AND doc.item_code='WORK_STANDARD' "
                + "AND module.item_code='COMMON' AND mg.group_code='CHANGE_MODULE' "
                + "AND dg.parent_group_id=mg.common_code_group_id AND doc.tenant_id=module.tenant_id "
                + "AND doc.tenant_id=dg.tenant_id AND mg.tenant_id=dg.tenant_id", Integer.class)).isEqualTo(2);
    }

    @Test
    void actualSeedRejectsConflictingHistoryItemWithoutPartialWritesAcrossTenants() throws Exception {
        jdbc.update("INSERT INTO tb_common_code_item "
                + "(tenant_id,group_id,item_code,item_nm,sort_order,use_at,parent_item_id) "
                + "SELECT doc.tenant_id,doc.common_code_group_id,'WORK_STANDARD','conflicting label',140,'Y',"
                + "module.common_code_item_id FROM tb_common_code_group doc "
                + "JOIN tb_common_code_item module ON module.group_id=doc.parent_group_id "
                + "AND module.tenant_id=doc.tenant_id AND module.item_code='COMMON' "
                + "WHERE doc.tenant_id=72 AND doc.group_code='CHANGE_DOC_TYPE'");
        String groups = "SELECT common_code_group_id,tenant_id,group_code,parent_group_id,use_at "
                + "FROM tb_common_code_group ORDER BY common_code_group_id";
        String items = "SELECT common_code_item_id,tenant_id,group_id,item_code,item_nm,sort_order,use_at,"
                + "parent_item_id FROM tb_common_code_item ORDER BY common_code_item_id";
        List<?> groupsBefore = jdbc.queryForList(groups);
        List<?> itemsBefore = jdbc.queryForList(items);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_common_code_item "
                + "WHERE tenant_id=72 AND item_code='WORK_STANDARD' AND item_nm='conflicting label'",
                Integer.class)).isEqualTo(1);

        assertThatThrownBy(() -> seed(TENANT))
                .hasStackTraceContaining("Existing CHANGE_DOC_TYPE WORK_STANDARD item conflicts with required seed.");

        assertThat(jdbc.queryForList(groups)).isEqualTo(groupsBefore);
        assertThat(jdbc.queryForList(items)).isEqualTo(itemsBefore);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_common_code_group "
                + "WHERE group_code='WORK_STANDARD_CHANGE_TYPE'", Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_common_code_item "
                + "WHERE item_code IN ('NEW','FORMULA_CHANGE','PROCESS_CHANGE','QUALITY_ANALYSIS_SPEC_CHANGE')",
                Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_common_code_item "
                + "WHERE item_code='WORK_STANDARD'", Integer.class)).isEqualTo(1);
    }

    private int count(String table, long id) {
        return jdbc.queryForObject("SELECT count(*) FROM " + table + " WHERE work_standard_id=?", Integer.class, id);
    }

    private interface CheckedAction { void run() throws Exception; }

    private static void assertStatus(HttpStatus expected, CheckedAction action) {
        assertThatThrownBy(action::run).isInstanceOfSatisfying(ResponseStatusException.class,
                ex -> assertThat(ex.getStatus()).isEqualTo(expected));
    }

    private static WorkStandardRequestVO request(long material, String management, int rows) {
        WorkStandardRequestVO request = new WorkStandardRequestVO();
        request.setMaterialId(material);
        request.setChangeType("NEW");
        request.setManagementNo(management);
        request.setApplyStartDt(LocalDate.of(2026, 12, 3));
        WorkStandardRequestVO.ProcessRow[] process = new WorkStandardRequestVO.ProcessRow[rows];
        WorkStandardRequestVO.FormulaRow[] formula = new WorkStandardRequestVO.FormulaRow[rows];
        WorkStandardRequestVO.SubMaterialRow[] sub = new WorkStandardRequestVO.SubMaterialRow[rows];
        WorkStandardRequestVO.SetProductRow[] set = new WorkStandardRequestVO.SetProductRow[rows];
        for (int i = 0; i < rows; i++) {
            process[i] = new WorkStandardRequestVO.ProcessRow();
            process[i].setProcessMapId(1L);
            process[i].setDescription("p" + (i + 1));
            formula[i] = new WorkStandardRequestVO.FormulaRow();
            formula[i].setMaterialId(11L);
            formula[i].setInputOrder("가" + (i + 1));
            formula[i].setContentWeight(BigDecimal.ONE);
            formula[i].setContentPercent(new BigDecimal("100").divide(new BigDecimal(rows)));
            sub[i] = new WorkStandardRequestVO.SubMaterialRow();
            sub[i].setMaterialId(11L);
            sub[i].setRequiredQty(BigDecimal.ONE);
            sub[i].setConsumeProcess("s" + (i + 1));
            set[i] = new WorkStandardRequestVO.SetProductRow();
            set[i].setMaterialId(11L);
            set[i].setQty(BigDecimal.ONE);
            set[i].setRemark("set" + (i + 1));
        }
        request.setProcessRows(Arrays.asList(process));
        request.setFormulaRows(Arrays.asList(formula));
        request.setSubMaterialRows(Arrays.asList(sub));
        request.setSetProductRows(Arrays.asList(set));
        return request;
    }
}
