package egovframework.let.groupware.community.works.mapper;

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
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

import egovframework.let.groupware.community.works.domain.repository.WorksDAO;

class WorksMapperXmlTest {

    private static final String RESOURCE =
            "egovframework/mapper/let/groupware/community/works/Works_SQL_postgresql.xml";

    private Configuration parse() throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream in = Resources.getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(in, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        return configuration;
    }

    private String sql(Configuration configuration, String id) {
        Map<String, Object> params = new HashMap<>();
        params.put("ids", Arrays.asList(1L, 2L));
        params.put("expectedUpdatedAt", "x");
        params.put("keyword", "x");
        return configuration.getMappedStatement("WorksDAO." + id).getBoundSql(params).getSql()
                .replaceAll("\\s+", " ");
    }

    @Test
    void everyDaoMethodHasAMappedStatement() throws Exception {
        Configuration configuration = parse();
        List<String> missing = new ArrayList<>();
        for (Method method : WorksDAO.class.getDeclaredMethods()) {
            if (Modifier.isPublic(method.getModifiers()) && !configuration.hasStatement("WorksDAO." + method.getName())) {
                missing.add(method.getName());
            }
        }
        assertThat(missing).isEmpty();
    }

    @Test
    void everyStatementIsTenantScoped() throws Exception {
        Configuration configuration = parse();
        for (Method method : WorksDAO.class.getDeclaredMethods()) {
            if (Modifier.isPublic(method.getModifiers())) {
                assertThat(sql(configuration, method.getName())).as(method.getName()).contains("tenant_id");
            }
        }
    }

    @Test
    void rowFiltersAreBoundByColumnType() throws Exception {
        Map<String, Object> params = new HashMap<>();
        List<Map<String, Object>> filters = new ArrayList<>();
        for (String type : new String[] { "TEXT", "NUMBER", "DATE", "SELECT", "USER", "DEPARTMENT" }) {
            Map<String, Object> filter = new HashMap<>();
            filter.put("key", "c1");
            filter.put("type", type);
            filter.put("value", "x");
            filter.put("choices", Arrays.asList("a", "b"));
            filter.put("from", "1");
            filter.put("to", "2");
            filters.add(filter);
        }
        params.put("filters", filters);
        String sql = parse().getMappedStatement("WorksDAO.countRows").getBoundSql(params).getSql()
                .replaceAll("\\s+", " ");
        assertThat(sql).contains("::numeric >= CAST(? AS numeric)", "r.values_json ->> ? >= ?",
                "r.values_json ->> ? IN ( ? , ? )", "u.user_nm ILIKE", "d.department_nm ILIKE",
                "r.values_json ->> ? ILIKE");
        assertThat(sql).doesNotContain("c1", "'x'");
    }

    @Test
    void rowsAreBoundedByCreatedDateAndShowTheWriter() throws Exception {
        Configuration configuration = parse();
        assertThat(sql(configuration, "selectRows")).contains("r.created_at >= CAST(? AS date)",
                "r.created_at < CAST(? AS date) + 1", "r.created_by_name", "created_at_text");
        assertThat(sql(configuration, "countRows")).contains("r.created_by_name ILIKE");
    }

    @Test
    void chartsAggregateTheFilteredRowsAndKeepSettingsPerUser() throws Exception {
        Configuration configuration = parse();
        assertThat(sql(configuration, "selectChartData")).contains("r.created_at >= CAST(? AS date)", "GROUP BY");
        for (String id : new String[] { "selectChartSettings", "upsertChartSettings", "deleteChartSettings" }) {
            assertThat(sql(configuration, id)).as(id).contains("user_id");
        }
    }

    @Test
    void rowResultMapCarriesTheWriterAndCreatedTime() throws Exception {
        assertThat(parse().getResultMap("WorksDAO.worksRowMap").getMappedProperties())
                .contains("createdByName", "createdAt");
    }

    @Test
    void columnStatementsCarryTheBulkEditSetting() throws Exception {
        Configuration configuration = parse();
        for (String id : new String[] { "selectColumns", "insertColumn", "updateColumn" }) {
            assertThat(sql(configuration, id)).as(id).contains("bulk_edit_yn");
        }
    }

    @Test
    void updateMergesValuesSoHiddenColumnsSurvive() throws Exception {
        assertThat(sql(parse(), "updateRow")).contains("values_json = values_json ||");
    }
}
