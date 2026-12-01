package egovframework.let.system.modules.mapper;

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

class SystemModuleSqlContractTest {

    @Test
    void platformOnlyColumnIsMappedSelectedInsertedAndUpdated() throws Exception {
        String xml = mapperXml();
        assertThat(xml).contains("<result property=\"platformOnlyAt\" column=\"platform_only_at\"/>");
        Map<String, String> s = statements();
        assertThat(s.get("selectModuleList")).contains("m.platform_only_at");
        assertThat(s.get("selectModuleById")).contains("m.platform_only_at");
        assertThat(s.get("insertModule")).contains("platform_only_at", "#{platformOnlyAt}");
        assertThat(s.get("updateModule")).containsPattern("platform_only_at\\s*=\\s*#\\{platformOnlyAt\\}");
    }

    @Test
    void listFiltersPlatformOnlyModulesWhenRequested() throws Exception {
        String list = statements().get("selectModuleList");
        assertThat(list).containsPattern("<if test=\"excludePlatformOnly[^\"]*\">\\s*AND m\\.platform_only_at = 'N'");
        assertThat(list).contains("m.tenant_id = #{tenantId}");
        assertThat(mapperXml()).doesNotContain("${");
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
                .getResourceAsStream("egovframework/mapper/let/system/modules/EgovSystemModule_SQL_postgresql.xml")) {
            return StreamUtils.copyToString(Objects.requireNonNull(stream, "mapper"), StandardCharsets.UTF_8);
        }
    }
}
