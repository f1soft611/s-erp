package egovframework.let.groupware.community.workspace.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.HashMap;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class WorkspaceUnreadMapperXmlTest {

    private static final String RESOURCE =
            "egovframework/mapper/let/groupware/community/workspace/Workspace_SQL_postgresql.xml";

    @Test
    void everyReadStatementIsLimitedToTheTenantAndUser() throws Exception {
        Configuration configuration = new Configuration();
        // 표 보기 검색이 업무 표의 조건 조각을 함께 써서 먼저 읽는다.
        String works = "egovframework/mapper/let/groupware/community/works/Works_SQL_postgresql.xml";
        try (InputStream in = Resources.getResourceAsStream(works)) {
            new XMLMapperBuilder(in, configuration, works, configuration.getSqlFragments()).parse();
        }
        try (InputStream in = Resources.getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(in, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        for (String id : new String[] { "insertReadBaselines", "selectUnreadCounts", "upsertRead" }) {
            String sql = configuration.getMappedStatement("WorkspaceDAO." + id)
                    .getBoundSql(new HashMap<String, Object>()).getSql().replaceAll("\\s+", " ");
            assertThat(sql).as(id).contains("tb_groupware_workspace_read_dt", "tenant_id", "user_id");
        }
        for (String id : new String[] { "insertPostView", "countPostViews" }) {
            String sql = configuration.getMappedStatement("WorkspaceDAO." + id)
                    .getBoundSql(new HashMap<String, Object>()).getSql().replaceAll("\\s+", " ");
            assertThat(sql).as(id).contains("tb_groupware_workspace_post_view_dt", "tenant_id", "post_id");
        }
    }
}
