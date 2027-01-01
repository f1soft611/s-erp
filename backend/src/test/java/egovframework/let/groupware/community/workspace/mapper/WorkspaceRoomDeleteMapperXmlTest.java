package egovframework.let.groupware.community.workspace.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;
import org.springframework.util.StreamUtils;

/** 삭제(숨김)한 방은 방을 읽는 모든 SQL에서 빠져야 한다. */
class WorkspaceRoomDeleteMapperXmlTest {

    private static final String RESOURCE =
            "egovframework/mapper/let/groupware/community/workspace/Workspace_SQL_postgresql.xml";

    @Test
    void roomReadsSkipDeletedRooms() throws Exception {
        Configuration configuration = configurationWithWorks();
        Map<String, Object> params = new HashMap<>();
        for (String id : new String[] { "selectAccessibleRooms", "selectRoomById", "selectRoomLevelRank", "updateRoom" }) {
            String sql = configuration.getMappedStatement("WorkspaceDAO." + id)
                    .getBoundSql(params).getSql().replaceAll("\\s+", " ");
            assertThat(sql).as(id).contains("deleted_yn = 'N'");
        }
        assertThat(configuration.getMappedStatement("WorkspaceDAO.softDeleteRoom").getBoundSql(params).getSql())
                .contains("deleted_yn = 'Y'", "tenant_id");
    }

    @Test
    void notificationsAndAttachmentSearchSkipDeletedRooms() throws Exception {
        String notification = "egovframework/mapper/let/groupware/notification/Notification_SQL_postgresql.xml";
        Configuration configuration = new Configuration();
        try (InputStream in = Resources.getResourceAsStream(notification)) {
            new XMLMapperBuilder(in, configuration, notification, configuration.getSqlFragments()).parse();
        }
        Map<String, Object> params = new HashMap<>();
        for (String id : new String[] { "selectUnreadCount", "selectNotifications" }) {
            assertThat(configuration.getMappedStatement("NotificationDAO." + id).getBoundSql(params).getSql())
                    .as(id).contains("dr.deleted_yn = 'Y'");
        }
        try (InputStream in = Resources.getResourceAsStream(
                "egovframework/mapper/let/search/UnifiedSearch_SQL_postgresql.xml")) {
            String xml = StreamUtils.copyToString(in, StandardCharsets.UTF_8);
            assertThat(xml.substring(xml.indexOf("<sql id=\"fileBase\">"), xml.indexOf("<sql id=\"visibleFiles\">")))
                    .contains("dr.deleted_yn = 'Y'");
        }
    }

    @Test
    void theSheetSearchReusesTheWorksColumnConditionsOnPostValues() throws Exception {
        Configuration configuration = configurationWithWorks();
        Map<String, Object> filter = new HashMap<>();
        filter.put("type", "NUMBER");
        filter.put("key", "f1");
        filter.put("from", "3");
        Map<String, Object> params = new HashMap<>();
        params.put("filters", java.util.Collections.singletonList(filter));
        params.put("statusIds", java.util.Collections.singletonList(2L));

        String sql = configuration.getMappedStatement("WorkspaceDAO.selectSheetRows").getBoundSql(params).getSql();

        org.junit.jupiter.api.Assertions.assertTrue(sql.contains("(r.values_json ->> ?)::numeric >= CAST(? AS numeric)"), sql);
        org.junit.jupiter.api.Assertions.assertTrue(sql.contains("p.column_id IN"), sql);
    }

    /** 방 글 검색은 업무 표 Mapper 의 조건 조각을 함께 쓴다. */
    private static Configuration configurationWithWorks() throws Exception {
        Configuration configuration = new Configuration();
        for (String resource : new String[] {
                "egovframework/mapper/let/groupware/community/works/Works_SQL_postgresql.xml", RESOURCE }) {
            try (InputStream in = Resources.getResourceAsStream(resource)) {
                new XMLMapperBuilder(in, configuration, resource, configuration.getSqlFragments()).parse();
            }
        }
        return configuration;
    }

    @Test
    void postReadsSkipDeletedPosts() throws Exception {
        Configuration configuration = configurationWithWorks();
        Map<String, Object> params = new HashMap<>();
        for (String id : new String[] { "selectPosts", "selectPostCount", "selectColumnPostCounts", "selectPostById",
                "countPostsInColumn", "countPostsWithValue", "selectCommentLocation", "updatePost", "updatePostValues", "selectSheetRows", "selectSheetCount",
                "selectGanttItems", "countUndatedPosts" }) {
            String sql = configuration.getMappedStatement("WorkspaceDAO." + id).getBoundSql(params).getSql();
            assertThat(sql).as(id).contains("deleted_yn = 'N'", "tenant_id");
        }
        assertThat(egovframework.let.search.domain.model.SearchDocType.WORKSPACE_POST.getActiveCondition())
                .isEqualTo("h.deleted_yn = 'N'");
    }

    @Test
    void searchAndBookmarksSkipDeletedRooms() throws Exception {
        for (String resource : new String[] { "egovframework/mapper/let/search/UnifiedSearch_SQL_postgresql.xml",
                "egovframework/mapper/com/common/CommonReaction_SQL_postgresql.xml" }) {
            try (InputStream in = Resources.getResourceAsStream(resource)) {
                assertThat(StreamUtils.copyToString(in, StandardCharsets.UTF_8)).as(resource)
                        .contains("wr.deleted_yn = 'N'");
            }
        }
    }
}
