package egovframework.com.common.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class CommonReactionMapperXmlTest {
    private Configuration load() throws Exception {
        String resource = "egovframework/mapper/com/common/CommonReaction_SQL_postgresql.xml";
        Configuration configuration = new Configuration();
        try (InputStream input = Resources.getResourceAsStream(resource)) {
            new XMLMapperBuilder(input, configuration, resource, configuration.getSqlFragments()).parse();
        }
        return configuration;
    }

    @Test
    void insertIsIdempotentAndDeleteIsScopedToTheOwnRow() throws Exception {
        Configuration configuration = load();
        assertThat(configuration.getMappedStatement("CommonReactionDAO.insertReaction")
                .getBoundSql(new HashMap<String, Object>()).getSql())
                .contains("ON CONFLICT (tenant_id, target_type, target_id, reaction_type, user_id) DO NOTHING");
        assertThat(configuration.getMappedStatement("CommonReactionDAO.deleteReaction")
                .getBoundSql(new HashMap<String, Object>()).getSql())
                .contains("tenant_id = ?").contains("user_id = ?").contains("reaction_type = ?");
    }

    @Test
    void summaryIsTenantScopedAndExpandsEveryRequestedId() throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 1L);
        params.put("userId", "hong");
        params.put("targetType", "NOTICE");
        params.put("targetIds", Arrays.asList(1L, 2L, 3L));
        String sql = load().getMappedStatement("CommonReactionDAO.selectReactionSummary")
                .getBoundSql(params).getSql();
        assertThat(sql).contains("tenant_id = ?").contains("target_id IN").contains("GROUP BY target_type, target_id");
        assertThat(sql.length() - sql.replace("?", "").length()).isEqualTo(7); // userId x2, tenant, type, ids x3
    }
    @Test
    void bookmarkListIsScopedToTheCallerAndPagedByReactionId() throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 1L);
        params.put("userId", "hong");
        params.put("limit", 21);
        params.put("beforeReactionId", 50L);
        String sql = load().getMappedStatement("CommonReactionDAO.selectBookmarks").getBoundSql(params).getSql();
        assertThat(sql).contains("r.tenant_id = ?").contains("r.user_id = ?").contains("reaction_type = 'BOOKMARK'")
                .contains("r.reaction_id < ?").contains("ORDER BY r.reaction_id DESC").contains("LIMIT ?")
                .contains("deleted_yn = 'N'").contains("is_deleted = 'N'");
        params.put("beforeReactionId", null);
        assertThat(load().getMappedStatement("CommonReactionDAO.selectBookmarks").getBoundSql(params).getSql())
                .doesNotContain("r.reaction_id < ?");
    }
}
