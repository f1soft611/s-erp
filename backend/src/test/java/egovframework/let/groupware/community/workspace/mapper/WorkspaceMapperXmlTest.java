package egovframework.let.groupware.community.workspace.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.mapping.MappedStatement;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;

class WorkspaceMapperXmlTest {

    private static final String RESOURCE =
            "egovframework/mapper/let/groupware/community/workspace/Workspace_SQL_postgresql.xml";

    private Configuration parse() throws Exception {
        Configuration configuration = new Configuration();
        // 표 보기 검색이 업무 표의 조건 조각을 함께 써서 먼저 읽는다.
        String works = "egovframework/mapper/let/groupware/community/works/Works_SQL_postgresql.xml";
        try (InputStream in = Resources.getResourceAsStream(works)) {
            new XMLMapperBuilder(in, configuration, works, configuration.getSqlFragments()).parse();
        }
        try (InputStream in = Resources.getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(in, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        return configuration;
    }

    private String sql(Configuration configuration, String id) {
        Map<String, Object> params = new HashMap<>();
        params.put("ids", Arrays.asList(1L, 2L));
        params.put("postIds", Arrays.asList(1L, 2L));
        params.put("expectedUpdatedAt", "x");
        params.put("columnId", 1L);
        params.put("cursorCreatedAt", "2026-11-30 10:00:00.000000");
        params.put("cursorPostId", 1L);
        params.put("limit", 21);
        MappedStatement statement = configuration.getMappedStatement("WorkspaceDAO." + id);
        return statement.getBoundSql(params).getSql().replaceAll("\\s+", " ");
    }

    @Test
    void postsCarryTheDocumentNumberOnReadAndInsert() throws Exception {
        Configuration configuration = parse();

        assertThat(configuration.getResultMap("WorkspaceDAO.workspacePostMap").getResultMappings())
                .extracting(mapping -> mapping.getProperty())
                .contains("docNo");
        assertThat(sql(configuration, "selectPostById")).contains("p.doc_no");
        assertThat(sql(configuration, "selectPosts")).contains("p.doc_no");
        assertThat(sql(configuration, "insertPost")).contains("doc_no");
    }

    @Test
    void everyDaoMethodHasAMappedStatement() throws Exception {
        Configuration configuration = parse();
        List<String> missing = new ArrayList<>();
        for (Method method : WorkspaceDAO.class.getDeclaredMethods()) {
            if (Modifier.isPublic(method.getModifiers()) && !configuration.hasStatement("WorkspaceDAO." + method.getName())) {
                missing.add(method.getName());
            }
        }
        assertThat(missing).isEmpty();
    }

    @Test
    void everyStatementIsTenantScoped() throws Exception {
        Configuration configuration = parse();
        for (Object name : configuration.getMappedStatementNames()) {
            String id = name.toString();
            if (!id.startsWith("WorkspaceDAO.") || id.substring(13).contains(".")) {
                continue;
            }
            String statementSql = sql(configuration, id.substring("WorkspaceDAO.".length()));
            if (statementSql.startsWith("INSERT")) {
                assertThat(statementSql).as(id).contains("tenant_id");
            } else {
                assertThat(statementSql).as(id).containsPattern("(tenant_id|la\\.tenant_id) = \\?");
            }
        }
    }

    @Test
    void commentsAreOnlyReadAndWrittenAsWorkspaceOwnerType() throws Exception {
        Configuration configuration = parse();
        for (String id : new String[] {"selectComments", "selectCommentById", "insertComment", "updateComment", "softDeleteComment"}) {
            assertThat(sql(configuration, id)).as(id).contains("'WORKSPACE'");
        }
        assertThat(sql(configuration, "updateComment")).contains("writer_id = ?");
    }

    @Test
    void deletedCommentBodyIsBlankedAndPostsAreOrderedNewestFirst() throws Exception {
        Configuration configuration = parse();
        assertThat(sql(configuration, "selectComments")).contains("CASE WHEN c.deleted_yn = 'Y' THEN NULL ELSE c.content END");
        assertThat(sql(configuration, "selectPosts")).contains("ORDER BY p.created_at DESC, p.post_id DESC");
        assertThat(sql(configuration, "selectPosts")).contains("(p.created_at, p.post_id) <", "p.column_id = ?", "LIMIT ?");
        assertThat(sql(configuration, "selectPostCount")).contains("COUNT(*)", "p.tenant_id = ?");
        assertThat(sql(configuration, "selectColumnPostCounts")).contains("GROUP BY", "p.column_id");
        assertThat(sql(configuration, "selectColumns")).contains("deleted_yn = 'N'");
    }

    @Test
    void commentListIncludesSystemCommentsButUserOnlyPathsStayUserOnly() throws Exception {
        Configuration configuration = parse();
        String list = sql(configuration, "selectComments");
        assertThat(list).contains("c.comment_type", "c.event_type").doesNotContain("c.comment_type = 'USER'");
        assertThat(configuration.getResultMap("WorkspaceDAO.workspaceCommentMap").getResultMappings())
                .extracting(mapping -> mapping.getProperty()).contains("commentType", "eventType");
        assertThat(sql(configuration, "selectCommentById")).contains("c.comment_type = 'USER'");
        assertThat(sql(configuration, "selectCommentLocation")).contains("c.comment_type = 'USER'");
    }

    @Test
    void commentLocationOnlyResolvesLiveWorkspaceUserComments() throws Exception {
        String sql = sql(parse(), "selectCommentLocation");
        assertThat(sql).contains("'WORKSPACE'", "c.comment_type = 'USER'", "c.deleted_yn = 'N'", "p.room_id", "c.comment_id = ?");
    }

    @Test
    void roomVisibilityComesFromUserOrDepartmentMembership() throws Exception {
        Configuration configuration = parse();
        String sql = sql(configuration, "selectAccessibleRooms");
        assertThat(sql).contains("m.member_type = 'USER'", "m.member_type = 'DEPARTMENT'", "level_rank IS NOT NULL");
        assertThat(sql(configuration, "updateRoom")).contains("updated_at, 'YYYY-MM-DD\"T\"HH24:MI:SS.US') = ?");
    }
}
