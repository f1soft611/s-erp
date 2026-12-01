package egovframework.let.system.history.access.mapper;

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

/** 접속 이력 Mapper SQL 계약 테스트(DB 없이 XML 을 읽어 검증). */
class SystemAccessLogMapperTest {

    @Test
    void insertUsesAllSpecColumnsWithBoundParametersOnly() throws Exception {
        String xml = mapperXml();
        assertThat(xml).contains("<mapper namespace=\"SystemAccessLogDAO\">").doesNotContain("${");
        String insert = statements().get("insertAccessLog");
        assertThat(insert).isNotNull().contains("INSERT INTO tb_system_access_log");
        String[] columns = { "tenant_id", "event_cd", "login_account_id", "login_code", "user_nm", "menu_code",
                "menu_nm", "menu_url", "fail_reason", "ip", "user_agent" };
        String[] params = { "tenantId", "eventCd", "loginAccountId", "loginCode", "userNm", "menuCode", "menuNm",
                "menuUrl", "failReason", "ip", "userAgent" };
        for (String c : columns) {
            assertThat(insert).as(c).contains(c);
        }
        for (String p : params) {
            assertThat(insert).as(p).contains("#{" + p);
        }
        // occurred_at 은 DB 기본값(CURRENT_TIMESTAMP), PK 는 IDENTITY 에 맡긴다.
        assertThat(insert).doesNotContain("occurred_at").doesNotContain("access_log_id");
        assertThat(insert.toLowerCase()).doesNotContain("password").doesNotContain("token");
    }

    @Test
    void selectMenuByUrlFiltersTenantUseAtAndTrailingSlash() throws Exception {
        String sql = statements().get("selectMenuByUrl");
        assertThat(sql).isNotNull().contains("FROM tb_menu").contains("tenant_id = #{tenantId}")
                .contains("use_at = 'Y'").contains("rtrim(menu_url, '/') = rtrim(#{url}, '/')")
                .contains("LIMIT 1").doesNotContain("${");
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
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(
                "egovframework/mapper/let/system/history/access/EgovSystemAccessLog_SQL_postgresql.xml")) {
            return StreamUtils.copyToString(Objects.requireNonNull(stream, "mapper"), StandardCharsets.UTF_8);
        }
    }
}
