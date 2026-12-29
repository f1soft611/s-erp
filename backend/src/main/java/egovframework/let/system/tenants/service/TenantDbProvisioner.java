package egovframework.let.system.tenants.service;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import egovframework.let.system.tenants.domain.model.TenantAdminVO;
import egovframework.let.system.tenants.domain.model.TenantCompanyVO;
import egovframework.let.system.tenants.domain.model.TenantCreateRequestVO;
import egovframework.let.utl.sim.service.EgovFileScrty;

/**
 * 새 테넌트 DB를 만들고 채운다. 연결 풀 없이 작업할 때만 접속한다.
 * 모든 동작은 다시 실행해도 결과가 같으며, 어떤 DB도 삭제하지 않는다.
 */
@Component
public class TenantDbProvisioner {

    private static final Pattern DB_NAME = Pattern.compile("serp_t\\d{10}");
    private static final Pattern URL = Pattern.compile("^(jdbc:postgresql://[^/]*/)([^?]*)(\\?.*)?$");

    private final String url;
    private final String userName;
    private final String password;
    private String[] locations = {"classpath:db/tenant"};

    @Autowired
    public TenantDbProvisioner(Environment env) {
        String type = env.getProperty("Globals.DbType");
        this.url = plainUrl(env.getProperty("Globals." + type + ".Url"));
        this.userName = env.getProperty("Globals." + type + ".UserName");
        this.password = env.getProperty("Globals." + type + ".Password");
    }

    public TenantDbProvisioner(String url, String userName, String password) {
        this.url = plainUrl(url);
        this.userName = userName;
        this.password = password;
    }

    /** SQL과 값을 로그에 남기는 log4jdbc 를 거치지 않고 PostgreSQL 드라이버로 직접 접속한다. */
    private static String plainUrl(String configured) {
        return configured == null ? "" : configured.replaceFirst("^jdbc:log4jdbc:", "jdbc:");
    }

    /**
     * @param createdByThisRecord 이 등록이 전에 만든 DB라고 기록돼 있는지. 아니면 같은 이름의 DB가 있을 때 실패한다.
     */
    public void createDatabase(String dbName, boolean createdByThisRecord) throws SQLException {
        requireTenantName(dbName);
        try (Connection connection = open(url)) {
            try (PreparedStatement query = connection.prepareStatement("SELECT 1 FROM pg_database WHERE datname = ?")) {
                query.setString(1, dbName);
                try (ResultSet found = query.executeQuery()) {
                    if (found.next()) {
                        if (createdByThisRecord) {
                            return;
                        }
                        throw new TenantProvisionException("같은 이름의 DB(" + dbName + ")가 이미 있습니다. DBA 확인이 필요합니다.");
                    }
                }
            }
            try (Statement statement = connection.createStatement()) {
                // dbName 은 위 패턴을 통과한 값이다.
                statement.execute("CREATE DATABASE \"" + dbName + "\" ENCODING 'UTF8' TEMPLATE template0");
            }
        }
    }

    /** 기준 구조(V1)만 적용한다. */
    public void migrateSchema(String dbName) {
        flyway(dbName).target("1").load().migrate();
    }

    /** 기초 데이터(V2 이후)를 적용한다. */
    public void migrateSeed(String dbName) {
        flyway(dbName).load().migrate();
    }

    public void upsertTenant(String dbName, long tenantId, TenantCreateRequestVO request) throws SQLException {
        TenantCompanyVO company = request.getCompany();
        TenantAdminVO admin = request.getAdmin();
        String sql = "INSERT INTO tb_tenant (tenant_id, tenant_code, tenant_nm, admin_email, admin_name,"
                + " business_registration_number, corporate_number, business_type, business_category,"
                + " president_name, post_code, address, telephone_no, facsimile_no, registration_date, onboarding_status)"
                + " OVERRIDING SYSTEM VALUE VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_DATE, 'COMPLETED')"
                + " ON CONFLICT (tenant_id) DO UPDATE SET tenant_nm = EXCLUDED.tenant_nm,"
                + " admin_email = EXCLUDED.admin_email, admin_name = EXCLUDED.admin_name,"
                + " corporate_number = EXCLUDED.corporate_number, business_type = EXCLUDED.business_type,"
                + " business_category = EXCLUDED.business_category, president_name = EXCLUDED.president_name,"
                + " post_code = EXCLUDED.post_code, address = EXCLUDED.address,"
                + " telephone_no = EXCLUDED.telephone_no, facsimile_no = EXCLUDED.facsimile_no,"
                + " updated_at = CURRENT_TIMESTAMP";
        try (Connection connection = open(dbUrl(dbName))) {
            update(connection, sql, tenantId, request.tenantCode(), company.getCompanyName(), admin.getAdminEmail(),
                    admin.getAdminName(), company.getBusinessNo(), company.getCorporateNo(), company.getBusinessType(),
                    company.getBusinessCategory(), company.getPresidentName(), company.getPostCode(),
                    company.getAddress(), company.getTelephoneNo(), company.getFacsimileNo());
        }
    }

    /** 플랫폼 관리자(f1soft)와 회사의 최초 관리자(ADMIN)를 한 트랜잭션으로 만든다. */
    public void upsertAccounts(String dbName, long tenantId, String platformPassword, TenantAdminVO admin,
            String temporaryPassword) throws Exception {
        try (Connection connection = open(dbUrl(dbName))) {
            connection.setAutoCommit(false);
            try {
                String platformId = TenantCreateRequestValidator.PLATFORM_LOGIN_ID;
                // 두 기본 계정의 사번은 고정값이다(오너 결정). 이후 사원은 사원 화면에서 자동 채번한다.
                upsertAccount(connection, tenantId, "PLATFORM_ADMIN", platformId, platformId, "플랫폼 관리자", null,
                        EgovFileScrty.encryptPassword(platformPassword, platformId), false);
                upsertAccount(connection, tenantId, "ADMIN", admin.getLoginId(), "admin", admin.getAdminName(),
                        admin.getAdminEmail(),
                        EgovFileScrty.encryptPassword(temporaryPassword, admin.getLoginId()), true);
                connection.commit();
            } catch (Exception ex) {
                connection.rollback();
                throw ex;
            }
        }
    }

    /** 테넌트 1건과 두 관리자를 확인하고 적용 버전을 돌려준다. */
    public String verify(String dbName, long tenantId) throws SQLException {
        try (Connection connection = open(dbUrl(dbName))) {
            Long admins = queryLong(connection, "SELECT count(DISTINCT r.role_code) FROM tb_login_account a"
                    + " JOIN tb_login_account_role lr ON lr.login_id = a.login_id"
                    + " JOIN tb_role r ON r.role_id = lr.role_id"
                    + " JOIN tb_user u ON u.login_id = a.login_id"
                    + " WHERE a.tenant_id = ? AND r.role_code IN ('PLATFORM_ADMIN', 'ADMIN')", tenantId);
            if (admins == null || admins != 2L) {
                throw new TenantProvisionException("생성한 DB에서 관리자 계정을 확인하지 못했습니다.");
            }
            try (Statement statement = connection.createStatement();
                    ResultSet result = statement.executeQuery("SELECT version FROM flyway_schema_history"
                            + " WHERE success ORDER BY installed_rank DESC LIMIT 1")) {
                result.next();
                return result.getString(1);
            }
        }
    }

    /** 역할로 계정을 찾는다. 재시도에서 로그인 ID를 고쳐도 계정이 늘지 않는다. */
    private void upsertAccount(Connection connection, long tenantId, String roleCode, String loginCode, String employeeNo,
            String userName,
            String email, String passwordHash, boolean changeRequired) throws SQLException {
        Long loginId = queryLong(connection, "SELECT a.login_id FROM tb_login_account a"
                + " JOIN tb_login_account_role lr ON lr.login_id = a.login_id"
                + " JOIN tb_role r ON r.role_id = lr.role_id"
                + " WHERE a.tenant_id = ? AND r.role_code = ?", tenantId, roleCode);
        String required = changeRequired ? "Y" : "N";
        if (loginId == null) {
            loginId = queryLong(connection, "INSERT INTO tb_login_account (tenant_id, login_code, password_hash,"
                    + " password_changed_at, use_at, password_change_required)"
                    + " VALUES (?, ?, ?, CASE WHEN ? = 'N' THEN CURRENT_TIMESTAMP END, 'Y', ?) RETURNING login_id",
                    tenantId, loginCode, passwordHash, required, required);
            update(connection, "INSERT INTO tb_user (tenant_id, login_id, employee_no, user_nm, email_addr, use_at,"
                    + " real_user_at) VALUES (?, ?, ?, ?, ?, 'Y', 'Y')", tenantId, loginId, employeeNo, userName, email);
            int granted = update(connection, "INSERT INTO tb_login_account_role (login_id, role_id)"
                    + " SELECT ?, role_id FROM tb_role WHERE tenant_id = ? AND role_code = ?",
                    loginId, tenantId, roleCode);
            if (granted != 1) {
                throw new TenantProvisionException("기초 데이터에서 " + roleCode + " 역할을 찾지 못했습니다.");
            }
        } else {
            update(connection, "UPDATE tb_login_account SET login_code = ?, password_hash = ?,"
                    + " password_change_required = ?, login_attempt_count = 0, locked_at = NULL,"
                    + " updated_at = CURRENT_TIMESTAMP WHERE login_id = ?",
                    loginCode, passwordHash, required, loginId);
            update(connection, "UPDATE tb_user SET user_nm = ?, email_addr = ?, updated_at = CURRENT_TIMESTAMP"
                    + " WHERE login_id = ?", userName, email, loginId);
        }
    }

    /** 아직 적용하지 않은 SQL을 번호순으로 적용한다. 파일 하나가 한 트랜잭션이며 실패하면 거기서 멈춘다. */
    public void migrate(String dbName) {
        // 업무가 테이블을 잡고 있으면 ALTER 가 끝없이 기다리며 그 테이블의 새 조회까지 막는다.
        flyway(dbName).initSql("SET lock_timeout = '10s'").load().migrate();
    }

    /** 마지막으로 성공한 SQL의 번호. */
    public String currentVersion(String dbName) throws SQLException {
        try (Connection connection = open(dbUrl(dbName));
                Statement statement = connection.createStatement();
                ResultSet result = statement.executeQuery("SELECT version FROM flyway_schema_history"
                        + " WHERE success ORDER BY installed_rank DESC LIMIT 1")) {
            if (!result.next()) {
                throw new SQLException("no applied migration");
            }
            return result.getString(1);
        }
    }

    /** 시험에서 다음 버전 파일을 더할 때 쓴다. */
    void setLocations(String... locations) {
        this.locations = locations;
    }

    private FluentConfiguration flyway(String dbName) {
        return Flyway.configure()
                .dataSource(dbUrl(dbName), userName, password)
                .locations(locations)
                .placeholderReplacement(false);
    }

    private String dbUrl(String dbName) {
        requireTenantName(dbName);
        Matcher matcher = URL.matcher(url);
        if (!matcher.matches()) {
            throw new TenantProvisionException("PostgreSQL 접속 설정에서만 테넌트 DB를 만들 수 있습니다.");
        }
        return matcher.group(1) + dbName + (matcher.group(3) == null ? "" : matcher.group(3));
    }

    private Connection open(String target) throws SQLException {
        return DriverManager.getConnection(target, userName, password);
    }

    private static void requireTenantName(String dbName) {
        if (dbName == null || !DB_NAME.matcher(dbName).matches()) {
            throw new IllegalArgumentException("테넌트 DB 이름이 아닙니다.");
        }
    }

    private static PreparedStatement prepare(Connection connection, String sql, Object... params) throws SQLException {
        PreparedStatement statement = connection.prepareStatement(sql);
        for (int i = 0; i < params.length; i++) {
            statement.setObject(i + 1, params[i]);
        }
        return statement;
    }

    private static int update(Connection connection, String sql, Object... params) throws SQLException {
        try (PreparedStatement statement = prepare(connection, sql, params)) {
            return statement.executeUpdate();
        }
    }

    private static Long queryLong(Connection connection, String sql, Object... params) throws SQLException {
        try (PreparedStatement statement = prepare(connection, sql, params);
                ResultSet result = statement.executeQuery()) {
            return result.next() ? result.getLong(1) : null;
        }
    }
}
