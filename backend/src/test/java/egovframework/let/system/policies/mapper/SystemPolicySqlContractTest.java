package egovframework.let.system.policies.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;
import org.springframework.util.StreamUtils;

class SystemPolicySqlContractTest {

    private static final String PREFIX = "20261105_004_";
    private static final String DDL = PREFIX + "create_system_policy_schema.sql";
    private static final String MENU = PREFIX + "seed_system_policy_menu.sql";
    private static final String ROLLBACK = PREFIX + "rollback_system_policy_schema.sql";
    private static final String MENU_ROLLBACK = PREFIX + "rollback_system_policy_menu.sql";
    private static final String CHANGE = PREFIX + "change_system_policy_schema.md";

    @Test
    void everyMapperStatementIsTenantScopedAndUsesBoundParametersOnly() throws Exception {
        Map<String, String> statements = statements();
        assertThat(statements).containsKeys("selectPolicyList", "selectPolicyById", "selectPolicyByIdForUpdate",
                "selectPolicyIdByCode", "selectTenantPolicyValuesForUpdate", "existsDeliveryPlanHeader",
                "insertPolicy", "updatePolicy", "updateTenantDeliveryPlanMode", "updateTenantOverDeliveryPolicy",
                "deletePolicy", "insertPolicyHistory", "selectPolicyHistoryList", "selectActiveUsers",
                "countActiveUsersByIds");
        for (Map.Entry<String, String> entry : statements.entrySet()) {
            assertThat(entry.getValue()).as(entry.getKey()).containsPattern("tenant_id\\s*=\\s*#\\{tenantId");
        }
        assertThat(mapperXml()).doesNotContain("${");
    }

    @Test
    void mapperLocksVersionsAndReadsBuiltInValuesFromTenantColumns() throws Exception {
        Map<String, String> s = statements();
        assertThat(s.get("selectPolicyByIdForUpdate")).contains("FOR UPDATE OF p");
        assertThat(s.get("selectTenantPolicyValuesForUpdate")).contains("FOR UPDATE");
        assertThat(s.get("selectPolicyList")).contains("t.delivery_plan_mode", "t.over_delivery_policy", "system_policy_at = 'Y'");
        assertThat(s.get("selectPolicyById")).contains("t.delivery_plan_mode", "t.over_delivery_policy");
        assertThat(s.get("updatePolicy")).contains("version = version + 1").containsPattern("version\\s*=\\s*#\\{version");
        assertThat(s.get("deletePolicy")).contains("system_policy_at = 'N'").containsPattern("version\\s*=\\s*#\\{version");
        assertThat(s.get("updateTenantDeliveryPlanMode")).contains("SET delivery_plan_mode = #{value}");
        assertThat(s.get("updateTenantOverDeliveryPolicy")).contains("SET over_delivery_policy = #{value}");
        assertThat(s.get("selectPolicyHistoryList")).contains("LIMIT 50");
        assertThat(s.get("selectActiveUsers")).contains("LIMIT 50", "use_at = 'Y'", "ESCAPE")
                .doesNotContain("email_addr", "mobile_no", "login_id");
        assertThat(s.get("countActiveUsersByIds")).contains("use_at = 'Y'", "<foreach");
    }

    @Test
    void platformOnlyConditionsAreBoundParameterIfBlocksOnEveryAccessStatement() throws Exception {
        Map<String, String> s = statements();
        for (String id : new String[] { "selectPolicyList", "selectPolicyById", "selectPolicyByIdForUpdate" }) {
            assertThat(s.get(id)).as(id).containsPattern("<if test=\"excludePlatformOnly\">\\s*AND p\\.platform_only_at = 'N'\\s*</if>");
            assertThat(s.get(id)).as(id).contains("p.platform_only_at AS platformOnlyAt");
        }
        // 삭제된 정책의 이력(정책 행 없음)이 비플랫폼에 노출되지 않도록 살아 있는 일반 정책 행이 있어야만 반환한다.
        assertThat(s.get("selectPolicyHistoryList"))
                .containsPattern("<if test=\"excludePlatformOnly\">\\s*AND EXISTS [(]\\s*SELECT 1\\s*FROM tb_system_policy hp\\s*WHERE hp[.]tenant_id = h[.]tenant_id\\s*AND hp[.]policy_id = h[.]policy_id\\s*AND hp[.]platform_only_at = 'N'\\s*[)]\\s*</if>")
                .doesNotContain("NOT EXISTS", "platform_only_at = 'Y'");
        // 그리드 소수점 정책 조회(전체 사용자)와 코드 기준 값 조회는 platform_only_at 으로 걸러지지 않는다.
        assertThat(s.get("selectGridDecimalPolicies")).doesNotContain("platform_only_at");
        assertThat(s.get("selectPolicyValueByCode")).doesNotContain("platform_only_at");
        assertThat(s.get("insertPolicy")).contains("platform_only_at").containsPattern("#\\{platformOnlyAt");
        assertThat(s.get("updatePolicy")).containsPattern("platform_only_at\\s*=\\s*#\\{platformOnlyAt");
        // 시스템 기본 정책 컬럼의 의미는 그대로 유지한다.
        assertThat(s.get("deletePolicy")).contains("system_policy_at = 'N'");
    }

    @Test
    void platformOnlyColumnScriptsExistInBothDatabaseFolders() throws Exception {
        for (String root : new String[] { "docs", "backend" }) {
            Path base = root.equals("docs") ? Paths.get("..", "docs", "database", "20261201") : Paths.get("DATABASE", "20261201");
            String add = read(base.resolve("20261201_002_add_platform_only_flags.sql"));
            assertThat(add).contains("tb_system_policy", "platform_only_at", "DEFAULT 'N'");
            String mark = read(base.resolve("20261201_004_mark_grid_decimal_policies_platform_only.sql"));
            assertThat(mark).contains("GRID_DECIMAL_COMMON", "GRID_DECIMAL_SETTINGS", "platform_only_at");
        }
    }

    @Test
    void ddlCreatesTenantScopedPolicyAndHistoryAndPreservesCurrentBuiltInValues() throws Exception {
        String sql = read(Paths.get("..", "docs", "database", "20261105", DDL));
        assertThat(sql).contains(
                "CREATE TABLE public.tb_system_policy (",
                "CREATE TABLE public.tb_system_policy_history (",
                "UNIQUE (tenant_id, policy_code)",
                "value_json JSONB NOT NULL",
                "options_json JSONB NOT NULL",
                "version INTEGER NOT NULL",
                "'BOOLEAN', 'NUMBER', 'SELECT', 'TEXT', 'DATE', 'USER_LIST'",
                "to_jsonb(t.delivery_plan_mode)",
                "to_jsonb(t.over_delivery_policy)",
                "ON CONFLICT (tenant_id, policy_code) DO NOTHING");
        String history = sql.substring(sql.indexOf("CREATE TABLE public.tb_system_policy_history"));
        history = history.substring(0, history.indexOf(");"));
        assertThat(history).doesNotContain("REFERENCES public.tb_system_policy").doesNotContain("CASCADE");
        assertThat(sql).doesNotContain("UPDATE public.tb_tenant");
    }

    @Test
    void menuSeedGrantsOnlyExistingPlatformAdminRoleAndRollbacksAreGuarded() throws Exception {
        String menu = read(Paths.get("..", "docs", "database", "20261105", MENU));
        assertThat(menu).contains("'/settings/system/policies'", "'ST_SYSTEM'", "'SETTINGS'", "r.role_code = 'PLATFORM_ADMIN'")
                .doesNotContain("INSERT INTO public.tb_role ", "tb_login_account", "TENANT_ADMIN");
        String rollback = read(Paths.get("..", "docs", "database", "20261105", ROLLBACK));
        assertThat(rollback.indexOf("RAISE EXCEPTION")).isGreaterThan(0)
                .isLessThan(rollback.indexOf("DROP TABLE"));
        assertThat(rollback).contains("system_policy_at = 'N'", "tb_system_policy_history");
        String menuRollback = read(Paths.get("..", "docs", "database", "20261105", MENU_ROLLBACK));
        assertThat(menuRollback.indexOf("RAISE EXCEPTION")).isGreaterThan(0)
                .isLessThan(menuRollback.indexOf("DELETE FROM"));
    }

    @Test
    void docsAndBackendCopiesAreIdentical() throws Exception {
        for (String file : new String[] { DDL, MENU, ROLLBACK, MENU_ROLLBACK, CHANGE }) {
            Path docsFile = Paths.get("..", "docs", "database", "20261105", file);
            Path backendFile = Paths.get("DATABASE", "20261105", file);
            assertThat(Files.exists(docsFile)).as("docs " + file).isTrue();
            assertThat(Files.exists(backendFile)).as("backend " + file).isTrue();
            assertThat(Files.readAllBytes(backendFile)).as(file).containsExactly(Files.readAllBytes(docsFile));
        }
    }

    private Map<String, String> statements() throws Exception {
        Matcher matcher = Pattern.compile("<(select|update|delete|insert)\\s+id=\"(\\w+)\"[^>]*>(.*?)</\\1>", Pattern.DOTALL)
                .matcher(mapperXml());
        Map<String, String> result = new HashMap<>();
        while (matcher.find()) {
            result.put(matcher.group(2), matcher.group(3));
        }
        return result;
    }

    private String mapperXml() throws Exception {
        try (InputStream stream = getClass().getClassLoader()
                .getResourceAsStream("egovframework/mapper/let/system/policies/EgovSystemPolicy_SQL_postgresql.xml")) {
            return StreamUtils.copyToString(Objects.requireNonNull(stream, "mapper"), StandardCharsets.UTF_8);
        }
    }

    private String read(Path path) throws Exception {
        assertThat(Files.exists(path)).as(path.toString()).isTrue();
        return new String(Files.readAllBytes(path), StandardCharsets.UTF_8);
    }
}