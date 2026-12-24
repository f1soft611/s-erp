package egovframework.let.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class DashboardWidgetMapperTest {
    private static final String RESOURCE =
            "egovframework/mapper/let/dashboard/DashboardWidget_SQL_postgresql.xml";

    @Test
    void everyStatementIsScopedToTenantAndUser() throws Exception {
        assertThat(sql("selectWidgets")).contains("tenant_id = ?", "user_id = ?");
        assertThat(sql("deleteWidgets")).contains("tenant_id = ?", "user_id = ?");
        assertThat(sql("insertWidget")).contains("tenant_id, user_id", "ON CONFLICT");
    }

    private String sql(String id) throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(RESOURCE)) {
            assertThat(input).as("widget mapper resource exists").isNotNull();
            new XMLMapperBuilder(input, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 71L);
        params.put("userId", 9L);
        return configuration.getMappedStatement("DashboardWidgetDAO." + id).getBoundSql(params).getSql();
    }
}
