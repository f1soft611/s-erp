package egovframework.let.system.tenants.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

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

import egovframework.com.cmm.LoginVO;
import egovframework.let.system.tenants.domain.model.TenantCreateRequestVO;
import egovframework.let.utl.sim.service.EgovFileScrty;

/** scripts/test-tenant-provisioning.sh 로 실행한다. 비밀번호는 시험용 임의 값이다. */
class TenantDbProvisionerDbTest {

    private static final String PLATFORM_PASSWORD = "platform-test-only";
    private static String baseUrl;
    private static TenantDbProvisioner provisioner;

    @BeforeAll
    static void connect() {
        baseUrl = System.getenv("SERP_TENANT_TEST_URL");
        assumeTrue(baseUrl != null);
        // 앱 설정은 SQL을 기록하는 log4jdbc 주소일 수 있다. 생성 작업은 그것을 거치지 않아야 한다.
        provisioner = new TenantDbProvisioner(baseUrl.replace("jdbc:", "jdbc:log4jdbc:"), "spike", "");
    }

    private static TenantCreateRequestVO request(String businessNo) {
        TenantCreateRequestVO request = TenantCreateRequestValidatorTest.request();
        request.getCompany().setBusinessNo(businessNo);
        return TenantCreateRequestValidator.validate(request);
    }

    private static JdbcTemplate jdbc(String dbName) {
        return new JdbcTemplate(new DriverManagerDataSource(baseUrl.replace("s-erp_central", dbName), "spike", ""));
    }

    private static void runAll(TenantCreateRequestVO request, long tenantId, String temporary, boolean owned) throws Exception {
        String db = request.dbName();
        provisioner.createDatabase(db, owned);
        provisioner.migrateSchema(db);
        provisioner.upsertTenant(db, tenantId, request);
        provisioner.migrateSeed(db);
        provisioner.upsertAccounts(db, tenantId, PLATFORM_PASSWORD, request.getAdmin(), temporary);
    }

    private static java.util.List<String> employeeNumbers(String db) {
        return jdbc(db).queryForList("SELECT employee_no FROM tb_user ORDER BY user_id", String.class);
    }

    private static LoginVO login(String dbName, String loginId, String password) throws Exception {
        DriverManagerDataSource dataSource = new DriverManagerDataSource(
                baseUrl.replace("s-erp_central", dbName), "spike", "");
        Configuration configuration = new Configuration(
                new Environment("test", new SpringManagedTransactionFactory(), dataSource));
        String resource = "egovframework/mapper/let/uat/uia/EgovLoginUsr_SQL_postgresql.xml";
        try (InputStream stream = TenantDbProvisionerDbTest.class.getClassLoader().getResourceAsStream(resource)) {
            new XMLMapperBuilder(stream, configuration, resource, configuration.getSqlFragments()).parse();
        }
        Map<String, Object> params = new HashMap<>();
        params.put("id", loginId);
        params.put("password", EgovFileScrty.encryptPassword(password, loginId));
        params.put("tenantId", null);
        params.put("tenantCode", null);
        params.put("roleCode", null);
        List<LoginVO> found = new SqlSessionTemplate(new SqlSessionFactoryBuilder().build(configuration))
                .selectList("loginDAO.actionLogin", params);
        assertThat(found).as(loginId).hasSize(1);
        return found.get(0);
    }

    @Test
    void appliesNewScriptsOneTransactionEachAndStopsAtTheFailingOne() throws Exception {
        TenantCreateRequestVO request = request("888-88-88888");
        runAll(request, 108L, "Temp-Passw0rd", false);
        String db = request.dbName();
        TenantDbProvisioner next = new TenantDbProvisioner(baseUrl, "spike", "");
        next.setLocations("classpath:db/tenant", "classpath:db/tenant-test-next");

        assertThatThrownBy(() -> next.migrate(db)).isInstanceOf(RuntimeException.class);

        assertThat(next.currentVersion(db)).isEqualTo("3");
        // 업무가 테이블을 잡고 있으면 끝없이 기다리지 않는다.
        assertThat(jdbc(db).queryForObject("SELECT lock_timeout FROM tb_migration_probe", String.class)).isEqualTo("10s");
        assertThat(jdbc(db).queryForObject("SELECT to_regclass('tb_migration_probe_two') IS NULL", Boolean.class)).isTrue();
    }

    @Test
    void buildsATenantDatabaseWhoseTwoAdminsCanLogIn() throws Exception {
        TenantCreateRequestVO request = request("111-11-11111");
        runAll(request, 101L, "Temp-Passw0rd", false);
        String db = request.dbName();

        assertThat(provisioner.verify(db, 101L)).isEqualTo("2");
        assertThat(jdbc(db).queryForObject("SELECT count(*) FROM tb_tenant", Integer.class)).isEqualTo(1);
        assertThat(jdbc(db).queryForObject(
                "SELECT count(*) FROM tb_menu WHERE menu_code IN ('ST_PLATFORM','ST_TENANT')", Integer.class)).isZero();
        assertThat(jdbc(db).queryForObject("SELECT pg_encoding_to_char(encoding) FROM pg_database WHERE datname = current_database()",
                String.class)).isEqualTo("UTF8");

        assertThat(employeeNumbers(db)).containsExactly("f1soft", "admin");

        LoginVO platform = login(db, "f1soft", PLATFORM_PASSWORD);
        assertThat(platform.getRoleCode()).isEqualTo("PLATFORM_ADMIN");
        assertThat(platform.isPasswordChangeRequired()).isFalse();
        assertThat(platform.getTenantCode()).isEqualTo("T1111111111");
        LoginVO admin = login(db, "admin.kim", "Temp-Passw0rd");
        assertThat(admin.getRoleCode()).isEqualTo("ADMIN");
        assertThat(admin.getName()).isEqualTo("홍길동");
        assertThat(admin.isPasswordChangeRequired()).isTrue();
    }

    @Test
    void rerunningWithEditedInputUpdatesInsteadOfDuplicating() throws Exception {
        TenantCreateRequestVO request = request("222-22-22222");
        runAll(request, 102L, "Temp-Passw0rd", false);

        request.getCompany().setCompanyName("바뀐 회사");
        request.getAdmin().setLoginId("new.admin");
        request.getAdmin().setAdminName("새 관리자");
        runAll(request, 102L, "Other-Passw0rd", true);
        String db = request.dbName();

        assertThat(jdbc(db).queryForObject("SELECT tenant_nm FROM tb_tenant", String.class)).isEqualTo("바뀐 회사");
        assertThat(jdbc(db).queryForObject("SELECT count(*) FROM tb_login_account", Integer.class)).isEqualTo(2);
        assertThat(jdbc(db).queryForObject("SELECT count(*) FROM tb_user", Integer.class)).isEqualTo(2);
        assertThat(jdbc(db).queryForObject("SELECT count(*) FROM tb_login_account_role", Integer.class)).isEqualTo(2);
        assertThat(employeeNumbers(db)).containsExactly("f1soft", "admin");
        assertThat(login(db, "new.admin", "Other-Passw0rd").getName()).isEqualTo("새 관리자");
        login(db, "f1soft", PLATFORM_PASSWORD);
    }

    @Test
    void neverTouchesADatabaseThisRegistrationDidNotCreate() {
        TenantCreateRequestVO request = request("333-33-33333");
        jdbc("s-erp_central").execute("CREATE DATABASE " + request.dbName());

        assertThatThrownBy(() -> provisioner.createDatabase(request.dbName(), false))
                .isInstanceOf(TenantProvisionException.class).hasMessageContaining("이미 있습니다");
        assertThat(jdbc(request.dbName()).queryForObject(
                "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'", Integer.class)).isZero();
    }

    @Test
    void refusesNamesOutsideTheTenantPattern() {
        for (String bad : new String[] {"postgres", "serp_t123", "serp_t1234567890\"; DROP DATABASE x; --"}) {
            assertThatThrownBy(() -> provisioner.createDatabase(bad, false)).as(bad)
                    .isInstanceOf(IllegalArgumentException.class);
        }
    }
}
