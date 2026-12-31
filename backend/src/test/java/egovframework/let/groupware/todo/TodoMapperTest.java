package egovframework.let.groupware.todo;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class TodoMapperTest {
    private static final String RESOURCE = "egovframework/mapper/let/groupware/todo/Todo_SQL_postgresql.xml";

    @Test
    void everyStatementIsOwnerScoped() throws Exception {
        Configuration configuration = configuration();
        Set<String> ids = new LinkedHashSet<>();
        for (String name : configuration.getMappedStatementNames()) {
            if (name.startsWith("TodoDAO.")) {
                ids.add(name);
            }
        }
        assertThat(ids).hasSizeGreaterThanOrEqualTo(28);
        for (String id : ids) {
            String sql = sql(configuration, id);
            assertThat(sql).as(id).contains("tenant_id");
            if (sql.matches("(?s).*tb_groupware_todo(_list|_label)?_hd.*")) {
                assertThat(sql).as(id).contains("user_id");
            }
        }
    }

    @Test
    void boardHasOpenTodayDoneAndTheirChildren() throws Exception {
        assertThat(sql(configuration(), "TodoDAO.selectBoard"))
                .contains("done_at IS NULL", "parent_todo_id", "'YYYY-MM-DD'");
    }

    private Configuration configuration() throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(RESOURCE)) {
            assertThat(input).as("todo mapper resource exists").isNotNull();
            new XMLMapperBuilder(input, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        return configuration;
    }

    private String sql(Configuration configuration, String id) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 71L);
        params.put("userId", 9L);
        params.put("todoIds", Arrays.asList(1L));
        return configuration.getMappedStatement(id).getBoundSql(params).getSql();
    }

    @Test
    void calendarReadsOnlyTodosMarkedForSchedule() throws Exception {
        assertThat(sql(configuration(), "TodoDAO.selectByDueRange")).contains("schedule_yn = 'Y'");
    }

    @Test
    void repeatIsStoredAndClearedOnlyOnce() throws Exception {
        Configuration configuration = configuration();
        assertThat(sql(configuration, "TodoDAO.insertTodo")).contains("repeat_type", "repeat_day");
        assertThat(sql(configuration, "TodoDAO.clearRepeat")).contains("repeat_type IS NOT NULL");
        assertThat(sql(configuration, "TodoDAO.updateDueDate")).contains("repeat_type");
    }

    @Test
    void reminderSendIsRecordedOnce() throws Exception {
        Configuration configuration = configuration();
        assertThat(sql(configuration, "TodoDAO.insertReminder")).contains("ON CONFLICT", "done_at IS NULL");
        assertThat(sql(configuration, "TodoDAO.selectDueReminders")).contains("NOT EXISTS", "done_at IS NULL", "LIMIT");
    }
}
