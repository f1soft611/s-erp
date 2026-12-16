package egovframework.let.groupware.activity.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.sql.Timestamp;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class MyActivityMapperXmlTest {
    private String sql(Map<String, Object> params) throws Exception {
        String resource = "egovframework/mapper/let/groupware/activity/MyActivity_SQL_postgresql.xml";
        Configuration configuration = new Configuration();
        try (InputStream input = Resources.getResourceAsStream(resource)) {
            new XMLMapperBuilder(input, configuration, resource, configuration.getSqlFragments()).parse();
        }
        return configuration.getMappedStatement("MyActivityDAO.selectActivities").getBoundSql(params).getSql();
    }

    private Map<String, Object> base() {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 1L);
        params.put("userIds", Arrays.asList("hong", "12"));
        params.put("limit", 21);
        return params;
    }

    @Test
    void everySourceIsScopedToTheTenantAndBothUserIdentifiers() throws Exception {
        String sql = sql(base());
        String compact = sql.replaceAll("\\s+", "");
        assertThat(compact).contains("h.changed_byIN(?,?)").contains("c.writer_idIN(?,?)")
                .contains("l.participant_user_idIN(?,?)").contains("r.user_idIN(?,?)");
        assertThat(sql.split("tenant_id = \\?", -1).length - 1).isEqualTo(4); // 네 출처 각각
        assertThat(sql).contains("c.comment_type = 'USER'").contains("c.deleted_yn = 'N'")
                .contains("ORDER BY a.occurred_at DESC, a.source_order DESC, a.source_id DESC");
    }

    @Test
    void filtersAndTheCursorAreOnlyAppliedWhenGiven() throws Exception {
        assertThat(sql(base())).doesNotContain("a.kind = ?").doesNotContain("a.module_cd = ?")
                .doesNotContain("a.occurred_at >=").doesNotContain("CAST(");
        Map<String, Object> params = base();
        params.put("kind", "COMMENT");
        params.put("moduleCd", "SALES");
        params.put("fromAt", new Timestamp(0));
        params.put("toBefore", new Timestamp(1));
        params.put("cursorAt", "2026-12-15T09:00:00.1");
        params.put("cursorSource", 2);
        params.put("cursorId", 3L);
        assertThat(sql(params)).contains("a.kind = ?").contains("AND a.module_cd = ?")
                .contains("a.occurred_at >= ? AND a.occurred_at < ?")
                .contains("(a.occurred_at, a.source_order, a.source_id)").contains("CAST(? AS timestamp)");
    }
}
