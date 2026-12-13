package egovframework.let.co.master.workstandard.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.concurrent.atomic.AtomicLong;
import javax.sql.DataSource;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.apache.ibatis.session.SqlSessionFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mybatis.spring.SqlSessionFactoryBean;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.MethodParameter;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.test.context.junit.jupiter.SpringExtension;
import org.springframework.test.context.transaction.AfterTransaction;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.EnableTransactionManagement;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.co.master.material.domain.repository.MaterialInfoDAO;
import egovframework.let.co.master.workstandard.domain.repository.WorkStandardDAOImpl;
import egovframework.let.co.master.workstandard.service.WorkStandardService;
import egovframework.let.co.master.workstandard.service.impl.WorkStandardServiceImpl;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;
import egovframework.let.system.protection.MenuPermissionGuard;

@ExtendWith(SpringExtension.class)
@ContextConfiguration(classes = WorkStandardSharedPostgresApiIntegrationTest.Config.class)
@EnabledIfEnvironmentVariable(named = "WORK_STANDARD_MCP_TEST_URL",
        matches = "jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/s_erp_mcp_test")
@Transactional
class WorkStandardSharedPostgresApiIntegrationTest {
    private static final String API = "/api/v1/co/master/work-standard";
    private static final long TENANT = 8_000_000_000_000L + System.currentTimeMillis();
    private static final long ACTOR = TENANT + 1;
    private static final long PRODUCT = TENANT + 2;
    private static final long INGREDIENT = TENANT + 3;

    @Configuration
    @EnableTransactionManagement
    static class Config {
        @Bean
        DataSource dataSource() {
            String url = System.getenv("WORK_STANDARD_MCP_TEST_URL");
            String user = System.getenv("WORK_STANDARD_MCP_TEST_USER");
            String password = System.getenv("WORK_STANDARD_MCP_TEST_PASSWORD");
            if (url == null || !url.matches("jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/s_erp_mcp_test")
                    || !"s_erp_mcp_test_writer".equals(user) || password == null || password.isEmpty()) {
                throw new IllegalStateException("The restricted isolated test target is required");
            }
            DriverManagerDataSource source = new DriverManagerDataSource(url, user, password);
            JdbcTemplate jdbc = new JdbcTemplate(source);
            Boolean safe = jdbc.queryForObject(
                    "SELECT current_database()='s_erp_mcp_test' AND current_user='s_erp_mcp_test_writer' "
                    + "AND session_user=current_user AND host(inet_server_addr())='127.0.0.1' "
                    + "AND NOT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls) "
                    + "AND NOT EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) "
                    + "AND NOT EXISTS (SELECT 1 FROM pg_database d WHERE d.datallowconn "
                    + "AND d.datname<>current_database() AND has_database_privilege(current_user,d.oid,'CONNECT')) "
                    + "AND NOT EXISTS (SELECT 1 FROM pg_roles p WHERE p.rolname IN "
                    + "('pg_read_server_files','pg_write_server_files','pg_execute_server_program') "
                    + "AND pg_has_role(current_user,p.oid,'MEMBER')) "
                    + "AND NOT EXISTS (SELECT 1 FROM pg_extension e WHERE e.extname<>'plpgsql') "
                    + "AND NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace "
                    + "WHERE n.nspname NOT IN ('pg_catalog','information_schema') "
                    + "AND has_function_privilege(current_user,p.oid,'EXECUTE')) "
                    + "FROM pg_roles r WHERE r.rolname=current_user", Boolean.class);
            if (!Boolean.TRUE.equals(safe)) {
                throw new IllegalStateException("The isolated database safety checks failed");
            }
            return source;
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

        @Bean WorkStandardService workStandardService(WorkStandardDAOImpl dao, MaterialInfoDAO materialDAO)
                throws Exception {
            IdSequenceService sequence = mock(IdSequenceService.class);
            AtomicLong next = new AtomicLong();
            when(sequence.nextValue(anyString(), anyString(), anyString()))
                    .thenAnswer(invocation -> Long.valueOf(next.incrementAndGet()));
            return new WorkStandardServiceImpl(dao, materialDAO, mock(SystemChangeHistoryService.class),
                    sequence, mock(SystemPolicyService.class));
        }
    }

    @Autowired private WorkStandardService service;
    @Autowired private DataSource source;
    private JdbcTemplate jdbc;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        jdbc = new JdbcTemplate(source);
        jdbc.execute("CREATE TABLE IF NOT EXISTS tb_co_work_standard_change_type_dt ("
                + "tenant_id BIGINT NOT NULL, work_standard_id BIGINT NOT NULL, "
                + "change_type_code VARCHAR(100) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, "
                + "created_by BIGINT NOT NULL, PRIMARY KEY (tenant_id,work_standard_id,change_type_code), "
                + "FOREIGN KEY (work_standard_id,tenant_id) "
                + "REFERENCES tb_co_work_standard_hd(work_standard_id,tenant_id))");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_tenant WHERE tenant_id=?", Integer.class, TENANT))
                .isZero();
        jdbc.update("INSERT INTO tb_tenant(tenant_id,tenant_code,tenant_nm,admin_email) VALUES (?,?,?,?)",
                TENANT, "synthetic-" + TENANT, "synthetic", "synthetic@example.invalid");
        jdbc.update("INSERT INTO tb_user(user_id,tenant_id,user_nm) VALUES (?,?,?)", ACTOR, TENANT, "synthetic");
        for (long id : new long[] {PRODUCT, INGREDIENT}) {
            jdbc.update("INSERT INTO tb_material_info(material_id,tenant_id,material_code,material_name,"
                    + "material_type_code) VALUES (?,?,?,?,?)", id, TENANT, "S" + id, "synthetic", "RAW");
        }
        for (String[] entry : new String[][] {
                {"WORK_STANDARD_CHANGE_TYPE", "NEW", "FORMULA_CHANGE", "PROCESS_CHANGE",
                        "SUB_MATERIAL_CHANGE", "SET_PRODUCT_CHANGE"},
                {"WORK_STANDARD_BOM_TYPE", "PURCHASE"}}) {
            Long group = jdbc.queryForObject("INSERT INTO tb_common_code_group(tenant_id,group_code,group_nm) "
                    + "VALUES (?,?,?) RETURNING common_code_group_id", Long.class, TENANT, entry[0], entry[0]);
            for (int index = 1; index < entry.length; index++) {
                jdbc.update("INSERT INTO tb_common_code_item(tenant_id,group_id,item_code,item_nm,sort_order) "
                        + "VALUES (?,?,?,?,?)", TENANT, group, entry[index], entry[index], index * 10);
            }
        }
        LoginVO user = new LoginVO();
        user.setTenantId(TENANT);
        user.setUniqId(Long.toString(ACTOR));
        mvc = MockMvcBuilders.standaloneSetup(new WorkStandardController(
                new ResultVoHelper(), service, mock(MenuPermissionGuard.class)))
                .setCustomArgumentResolvers(new HandlerMethodArgumentResolver() {
                    @Override public boolean supportsParameter(MethodParameter parameter) {
                        return parameter.hasParameterAnnotation(AuthenticationPrincipal.class);
                    }
                    @Override public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer container,
                            NativeWebRequest request,
                            org.springframework.web.bind.support.WebDataBinderFactory binder) {
                        return user;
                    }
                }).build();
    }

    @Test
    void createsAndReloadsFormulaWeightThroughApiAndPostgres() throws Exception {
        mvc.perform(post(API).contentType(MediaType.APPLICATION_JSON).content(payload("1.250")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.result.item.formulaRows[0].contentWeight").value(1.25));
        Long id = jdbc.queryForObject("SELECT work_standard_id FROM tb_co_work_standard_hd WHERE tenant_id=?",
                Long.class, TENANT);
        assertThat(jdbc.queryForObject("SELECT content_weight FROM tb_co_work_standard_formula_dt WHERE tenant_id=?",
                BigDecimal.class, TENANT)).isEqualByComparingTo("1.250");
        mvc.perform(get(API + "/" + id)).andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.formulaRows[0].contentWeight").value(1.25));
    }

    @Test
    void rejectsZeroFormulaWeightWithoutPersistingDocument() throws Exception {
        mvc.perform(post(API).contentType(MediaType.APPLICATION_JSON).content(payload("0")))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_co_work_standard_hd WHERE tenant_id=?",
                Integer.class, TENANT)).isZero();
    }

    @Test
    void revisesAndReloadsAllChangeCategoriesThroughApiAndPostgres() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        JsonNode original = mapper.readTree(mvc.perform(post(API)
                .contentType(MediaType.APPLICATION_JSON).content(payload("1.250")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString())
                .path("result").path("item").path("header");
        long originalId = original.path("workStandardId").asLong();
        ObjectNode request = (ObjectNode) mapper.readTree(payload("2.500"));
        request.remove("changeType");
        request.put("managementNo", "synthetic-revision-" + TENANT);
        request.put("applyStartDt", "2026-12-12");
        request.set("expectedUpdatedAt", original.path("updatedAt"));
        request.putArray("changeTypeCodes").add("SET_PRODUCT_CHANGE").add("SUB_MATERIAL_CHANGE")
                .add("PROCESS_CHANGE").add("FORMULA_CHANGE");

        JsonNode revised = mapper.readTree(mvc.perform(post(API + "/" + originalId + "/revisions")
                .contentType(MediaType.APPLICATION_JSON).content(request.toString()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.result.item.changeTypeCodes.length()").value(4))
                .andReturn().getResponse().getContentAsString()).path("result").path("item");
        long revisedId = revised.path("header").path("workStandardId").asLong();
        assertThat(revisedId).isNotEqualTo(originalId);
        assertThat(jdbc.queryForList("SELECT change_type_code FROM tb_co_work_standard_change_type_dt "
                + "WHERE tenant_id=? AND work_standard_id=?", String.class, TENANT, revisedId))
                .containsExactlyInAnyOrder("FORMULA_CHANGE", "PROCESS_CHANGE",
                        "SUB_MATERIAL_CHANGE", "SET_PRODUCT_CHANGE");
        mvc.perform(get(API + "/" + revisedId)).andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.changeTypeCodes").value(contains(
                        "FORMULA_CHANGE", "PROCESS_CHANGE", "SUB_MATERIAL_CHANGE", "SET_PRODUCT_CHANGE")))
                .andExpect(jsonPath("$.result.item.formulaRows[0].contentWeight").value(2.5));
        assertThat(jdbc.queryForList("SELECT change_type_code FROM tb_co_work_standard_change_type_dt "
                + "WHERE tenant_id=? AND work_standard_id=?", String.class, TENANT, originalId))
                .containsExactly("NEW");
    }

    @Test
    void rejectsOrdinaryFormulaChangeWithoutChangingPersistedRows() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        JsonNode original = mapper.readTree(mvc.perform(post(API)
                .contentType(MediaType.APPLICATION_JSON).content(payload("1.250")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString())
                .path("result").path("item").path("header");
        long id = original.path("workStandardId").asLong();
        ObjectNode request = (ObjectNode) mapper.readTree(payload("2.500"));
        request.set("expectedUpdatedAt", original.path("updatedAt"));
        mvc.perform(put(API + "/" + id).contentType(MediaType.APPLICATION_JSON).content(request.toString()))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("SELECT content_weight FROM tb_co_work_standard_formula_dt "
                + "WHERE tenant_id=? AND work_standard_id=?", BigDecimal.class, TENANT, id))
                .isEqualByComparingTo("1.250");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_co_work_standard_hd WHERE tenant_id=?",
                Integer.class, TENANT)).isEqualTo(1);
        mvc.perform(get(API + "/" + id)).andExpect(status().isOk())
                .andExpect(result -> assertThat(mapper.readTree(result.getResponse().getContentAsString())
                        .path("result").path("item").path("header").path("updatedAt"))
                        .isEqualTo(original.path("updatedAt")));
    }

    private String payload(String weight) {
        return "{\"materialId\":" + PRODUCT + ",\"changeType\":\"NEW\","
                + "\"managementNo\":\"synthetic-" + TENANT + "\",\"applyStartDt\":\"2026-12-11\","
                + "\"establishedDt\":\"2026-12-11\",\"processRows\":[],\"subMaterialRows\":[],"
                + "\"setProductRows\":[],\"formulaRows\":[{\"materialId\":" + INGREDIENT
                + ",\"inputOrder\":\"1\",\"contentWeight\":" + weight + ",\"bomType\":\"PURCHASE\"}]}";
    }

    @AfterTransaction
    void syntheticDataWasRolledBack() {
        JdbcTemplate check = new JdbcTemplate(source);
        assertThat(check.queryForObject("SELECT count(*) FROM tb_tenant WHERE tenant_id=?", Integer.class, TENANT))
                .isZero();
    }
}
