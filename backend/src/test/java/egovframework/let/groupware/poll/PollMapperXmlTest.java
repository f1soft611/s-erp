package egovframework.let.groupware.poll;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.mapping.MappedStatement;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import egovframework.let.groupware.poll.domain.model.PollAnswerRowVO;
import egovframework.let.groupware.poll.domain.model.PollOptionVO;

class PollMapperXmlTest {
    private static final String RESOURCE = "egovframework/mapper/let/groupware/poll/Poll_SQL_postgresql.xml";
    private Configuration configuration;

    @BeforeEach
    void parse() throws Exception {
        configuration = new Configuration();
        try (InputStream input = Resources.getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(input, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
    }

    private String sql(String id) {
        return configuration.getMappedStatement("PollDAO." + id).getBoundSql(params()).getSql();
    }

    private Map<String, Object> params() {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 1L);
        params.put("ownerType", "DOCUMENT");
        params.put("ownerId", 2L);
        params.put("ownerIds", Arrays.asList(2L, 3L));
        params.put("pollId", 4L);
        params.put("pollIds", Arrays.asList(4L, 5L));
        params.put("questionId", 6L);
        params.put("responseId", 7L);
        params.put("userId", 9L);
        PollOptionVO option = new PollOptionVO();
        option.setOptionOrder(1);
        option.setOptionText("A");
        params.put("options", Arrays.asList(option));
        PollAnswerRowVO answer = new PollAnswerRowVO();
        answer.setQuestionId(6L);
        params.put("answers", Arrays.asList(answer));
        return params;
    }

    @Test
    void everyStatementIsTenantScoped() {
        for (Object value : configuration.getMappedStatements()) {
            if (!(value instanceof MappedStatement)) {
                continue;
            }
            MappedStatement statement = (MappedStatement) value;
            String sql = statement.getBoundSql(params()).getSql();
            assertThat(sql).as(statement.getId()).contains("tenant_id");
            if (!sql.trim().startsWith("INSERT")) {
                assertThat(sql.replaceAll("\\s+", " ")).as(statement.getId()).containsPattern("tenant_id = \\?");
            }
        }
    }

    @Test
    void locksOnlyInWritePathsAndKeepsOwnerQueriesUnlocked() {
        assertThat(sql("selectPollsForUpdate")).contains("FOR UPDATE").contains("h.deleted_yn = 'N'");
        assertThat(sql("selectPollForUpdate")).contains("FOR UPDATE");
        assertThat(sql("selectPolls")).doesNotContain("FOR UPDATE");
        assertThat(sql("selectDocumentOwners")).doesNotContain("FOR UPDATE").contains("m.deleted_yn = 'N'");
        assertThat(sql("selectNoticeOwners")).doesNotContain("FOR UPDATE")
                .contains("p.board_type_code = 'NOTICE'").contains("p.is_deleted = 'N'");
        assertThat(sql("selectWorkspacePostOwners")).doesNotContain("FOR UPDATE")
                .contains("p.tenant_id = ?").contains("p.deleted_yn = 'N'");
    }

    @Test
    void anonymousNamesAreNotSelectedAndResponsesUpsert() {
        assertThat(sql("selectResponses")).contains("CASE WHEN h.anonymous_yn = 'Y' THEN NULL ELSE u.user_nm END");
        assertThat(sql("upsertResponse")).contains("ON CONFLICT (poll_id, respondent_user_id)")
                .contains("RETURNING response_id");
        assertThat(sql("insertAnswers")).contains("CAST(? AS bigint)");
    }
}
