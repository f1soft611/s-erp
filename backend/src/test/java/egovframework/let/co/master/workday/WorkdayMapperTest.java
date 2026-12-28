package egovframework.let.co.master.workday;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class WorkdayMapperTest {
    private static final String RESOURCE =
            "egovframework/mapper/let/co/master/workday/Workday_SQL_postgresql.xml";

    @Test
    void everyStatementIsLimitedToTenant() throws Exception {
        for (String id : Arrays.asList("selectWorkdayList", "selectWorkdayCount", "updateWorkday",
                "selectCompanyHolidayName", "selectWeekList", "applyHoliday")) {
            assertThat(sql(id)).contains("tenant_id = ?");
        }
        assertThat(sql("upsertGeneratedWorkday")).contains("tenant_id");
        assertThat(sql("upsertWeek")).contains("tenant_id");
    }

    @Test
    void regenerationResetsEveryRowIncludingManualOnesAndMemo() throws Exception {
        assertThat(sql("upsertGeneratedWorkday")).contains("work_memo = NULL").doesNotContain("'MANUAL'");
    }

    @Test
    void holidayRefreshKeepsManualRowsAndSkipsUnchangedOnes() throws Exception {
        assertThat(sql("applyHoliday")).contains("work_source = 'API'", "work_source IS DISTINCT FROM 'MANUAL'",
                "work_type IS DISTINCT FROM ?", "work_name IS DISTINCT FROM ?");
    }

    private String sql(String id) throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(RESOURCE)) {
            assertThat(input).as("workday mapper resource exists").isNotNull();
            new XMLMapperBuilder(input, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 71L);
        return configuration.getMappedStatement("WorkdayDAO." + id).getBoundSql(params).getSql();
    }
}
