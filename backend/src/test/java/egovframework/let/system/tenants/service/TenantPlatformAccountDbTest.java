package egovframework.let.system.tenants.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.mapping.Environment;
import org.apache.ibatis.session.Configuration;
import org.apache.ibatis.session.SqlSessionFactoryBuilder;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.mybatis.spring.transaction.SpringManagedTransactionFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import egovframework.let.hr.employee.domain.repository.EmployeeDAO;
import egovframework.let.system.tenants.domain.model.TenantCreateRequestVO;

/** 새 테넌트의 f1soft 계정은 수정 보호 대상으로 판별된다. */
class TenantPlatformAccountDbTest {

    private static EmployeeDAO dao;
    private static JdbcTemplate tenant;

    @BeforeAll
    static void createTenant() throws Exception {
        String baseUrl = System.getenv("SERP_TENANT_TEST_URL");
        assumeTrue(baseUrl != null);
        TenantCreateRequestVO request = TenantCreateRequestValidatorTest.request();
        request.getCompany().setBusinessNo("444-44-44444");
        request = TenantCreateRequestValidator.validate(request);
        TenantDbProvisioner provisioner = new TenantDbProvisioner(baseUrl, "spike", "");
        provisioner.createDatabase(request.dbName(), false);
        provisioner.migrateSchema(request.dbName());
        provisioner.upsertTenant(request.dbName(), 1L, request);
        provisioner.migrateSeed(request.dbName());
        provisioner.upsertAccounts(request.dbName(), 1L, "platform-test-only", request.getAdmin(), "Temp-Passw0rd");

        DriverManagerDataSource dataSource = new DriverManagerDataSource(
                baseUrl.replace("s-erp_central", request.dbName()), "spike", "");
        tenant = new JdbcTemplate(dataSource);
        Configuration configuration = new Configuration(
                new Environment("test", new SpringManagedTransactionFactory(), dataSource));
        String resource = "egovframework/mapper/let/hr/employee/Employee_SQL_postgresql.xml";
        try (InputStream stream = TenantPlatformAccountDbTest.class.getClassLoader().getResourceAsStream(resource)) {
            new XMLMapperBuilder(stream, configuration, resource, configuration.getSqlFragments()).parse();
        }
        dao = new EmployeeDAO();
        dao.setSqlSessionFactory(new SqlSessionFactoryBuilder().build(configuration));
    }

    private static boolean isProtected(String loginCode) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("loginId", tenant.queryForObject(
                "SELECT login_id FROM tb_login_account WHERE login_code = ?", Long.class, loginCode));
        return dao.isPlatformAdminAccount(params);
    }

    @Test
    void onlyThePlatformAccountIsProtected() throws Exception {
        assertThat(isProtected("f1soft")).isTrue();
        assertThat(isProtected("admin.kim")).isFalse();
    }

    @Test
    void thePlatformAccountIsNotCountedAsACompanyAdministrator() throws Exception {
        String resource = "egovframework/mapper/let/system/accounts/Account_SQL_postgresql.xml";
        Configuration configuration = new Configuration(
                new Environment("test", new SpringManagedTransactionFactory(), tenant.getDataSource()));
        try (InputStream stream = TenantPlatformAccountDbTest.class.getClassLoader().getResourceAsStream(resource)) {
            new XMLMapperBuilder(stream, configuration, resource, configuration.getSqlFragments()).parse();
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 1L);
        params.put("loginId", tenant.queryForObject(
                "SELECT login_id FROM tb_login_account WHERE login_code = 'admin.kim'", Long.class));
        params.put("adminRoleCodes", java.util.Arrays.asList("PLATFORM_ADMIN", "TENANT_ADMIN", "ADMIN"));

        try (org.apache.ibatis.session.SqlSession session =
                new SqlSessionFactoryBuilder().build(configuration).openSession()) {
            assertThat(session.<Integer>selectOne("AccountDAO.selectOtherAdminCount", params)).isZero();
        }
    }
}
