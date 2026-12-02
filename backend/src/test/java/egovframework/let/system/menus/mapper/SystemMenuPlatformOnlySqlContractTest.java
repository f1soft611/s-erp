package egovframework.let.system.menus.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;
import org.springframework.util.StreamUtils;

/** 플랫폼 전용(platform_only_at) 필터가 파라미터 바인딩 + 조건부 SQL 로만 적용되는지 확인한다. */
class SystemMenuPlatformOnlySqlContractTest {

    private static final String MENU_XML = "egovframework/mapper/let/system/menus/EgovSystemMenu_SQL_postgresql.xml";
    private static final String PERMISSION_XML =
            "egovframework/mapper/let/system/permissions/EgovSystemPermission_SQL_postgresql.xml";

    @Test
    void menuRowsCarryAndPersistPlatformOnlyFlag() throws Exception {
        Map<String, String> s = statements(MENU_XML);
        assertThat(xml(MENU_XML)).contains("property=\"platformOnlyAt\" column=\"platform_only_at\"");
        for (String id : new String[] { "selectMenuList", "selectActiveMenusForTenant", "selectMenuById" }) {
            assertThat(s.get(id)).as(id).contains("mn.platform_only_at");
        }
        assertThat(s.get("selectMenuList")).containsPattern("mn\\.platform_only_at\\s*!=\\s*'Y'");
        assertThat(s.get("insertMenu")).contains("platform_only_at", "#{platformOnlyAt}");
        assertThat(s.get("updateMenu")).contains("platform_only_at = #{platformOnlyAt}");
        assertThat(s.get("countPlatformOnlyMenu")).contains("mn.platform_only_at = 'Y'");
    }

    @Test
    void menuReadsFilterPlatformOnlyModulesOnlyWhenExcludeFlagIsBound() throws Exception {
        Map<String, String> s = statements(MENU_XML);
        assertThat(s.get("selectMenuList"))
                .contains("<if test=\"excludePlatformOnly\">")
                .containsPattern("m\\.platform_only_at\\s*!=\\s*'Y'");
        // 단건 조회에는 플랫폼 전용 필터가 없고(역할 부여 검증은 countPlatformOnlyMenu) 죽은 변형도 없다.
        assertThat(s.get("selectMenuById")).doesNotContain("excludePlatformOnly");
        assertThat(s).doesNotContainKey("selectVisibleMenuPermissionCodes");
        assertThat(s.get("selectMenuList")).doesNotContain("platform_only_at = 'N'");
        assertThat(xml(MENU_XML)).doesNotContain("${");
    }

    @Test
    void menuPermissionCodeReadsFilterPlatformOnlyPermissions() throws Exception {
        Map<String, String> s = statements(MENU_XML);
        for (String id : new String[] { "selectMenuPermissionCodeRows", "selectRoleMenuPermissionCodeRows" }) {
            assertThat(s.get(id)).as(id).containsPattern("p\\.platform_only_at\\s*!=\\s*'Y'");
        }
        assertThat(s.get("selectMenuPermissionCodeRows")).contains("<if test=\"excludePlatformOnly\">");
        assertThat(s.get("selectRoleMenuPermissionCodeRows")).contains("<if test=\"excludePlatformOnly\">");
    }

    @Test
    void platformOnlyCountsUsedByRoleGrantGuardAreBound() throws Exception {
        Map<String, String> s = statements(MENU_XML);
        assertThat(s.get("countPlatformOnlyMenu")).contains("m.platform_only_at = 'Y'")
                .containsPattern("tenant_id\\s*=\\s*#\\{tenantId\\}").containsPattern("menu_id\\s*=\\s*#\\{menuId\\}");
        assertThat(s.get("countPlatformOnlyPermissionCodes")).contains("platform_only_at = 'Y'", "<foreach");
    }

    @Test
    void roleGrantDeleteKeepsPlatformOnlyCodesAndVisibleRoleCountIsBound() throws Exception {
        Map<String, String> s = statements(MENU_XML);
        assertThat(s.get("deleteRoleMenuPermissions"))
                .contains("<if test=\"excludePlatformOnly\">")
                .containsPattern("permission_id\\s+NOT\\s+IN")
                .containsPattern("platform_only_at\\s*=\\s*'Y'")
                .containsPattern("role_id\\s*=\\s*#\\{roleId\\}")
                .containsPattern("menu_id\\s*=\\s*#\\{menuId\\}");
        assertThat(s.get("countVisibleRole"))
                .containsPattern("tenant_id\\s*=\\s*#\\{tenantId\\}")
                .containsPattern("role_id\\s*=\\s*#\\{roleId\\}")
                .containsPattern("role_code\\s*!=\\s*#\\{protectedRoleCode\\}");
    }

    @Test
    void permissionListFiltersPlatformOnlyAndExposesFlag() throws Exception {
        String xml = xml(PERMISSION_XML);
        Map<String, String> s = statements(PERMISSION_XML);
        assertThat(xml).contains("property=\"platformOnlyAt\" column=\"platform_only_at\"");
        assertThat(s.get("selectActivePermissionList"))
                .contains("platform_only_at", "<if test=\"excludePlatformOnly\">")
                .containsPattern("platform_only_at\\s*!=\\s*'Y'");
        assertThat(xml).doesNotContain("${");
    }

    private Map<String, String> statements(String path) throws Exception {
        Matcher matcher = Pattern.compile("<(select|update|delete|insert)\\s+id=\"(\\w+)\"[^>]*>(.*?)</\\1>",
                Pattern.DOTALL).matcher(xml(path));
        Map<String, String> result = new HashMap<>();
        while (matcher.find()) {
            result.put(matcher.group(2), matcher.group(3));
        }
        return result;
    }

    private String xml(String path) throws Exception {
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(path)) {
            return StreamUtils.copyToString(Objects.requireNonNull(stream, path), StandardCharsets.UTF_8);
        }
    }
}
