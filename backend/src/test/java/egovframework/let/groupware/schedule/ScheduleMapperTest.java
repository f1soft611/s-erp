package egovframework.let.groupware.schedule;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class ScheduleMapperTest {
    private static final String RESOURCE =
            "egovframework/mapper/let/groupware/schedule/Schedule_SQL_postgresql.xml";

    @Test
    void readsAreLimitedToTenantAndVisibleScopes() throws Exception {
        for (String id : Arrays.asList("selectSchedules", "selectSchedule")) {
            assertThat(sql(id)).contains("h.tenant_id = ?", "h.scope_code = 'COMPANY'", "h.created_by = ?",
                    "h.scope_code = 'SHARED'", "s.user_id = ?");
        }
    }

    @Test
    void writesAreLimitedToTenant() throws Exception {
        for (String id : Arrays.asList("updateSchedule", "deleteSchedule", "deleteShares", "selectShares",
                "countActiveUsers")) {
            assertThat(sql(id)).contains("tenant_id = ?");
        }
    }

    @Test
    void companyPermissionComesOnlyFromRoleGrantsOnOverviewMenu() throws Exception {
        assertThat(sql("countCompanyPermission")).contains("tb_role_menu_permission", "'GW_OVERVIEW'",
                "'SCHEDULE_COMPANY'", "mn.tenant_id = ?").doesNotContain("tb_menu_permission ", "rmp.role_id = ?");
    }

    @Test
    void shareTargetsCarryProfileImageWithEmployeePhotoAsFallback() throws Exception {
        assertThat(sql("selectShares")).contains("la.profile_image", "u.photo_image", "la.tenant_id = u.tenant_id")
                .contains("photoImage");
    }

    private String sql(String id) throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(RESOURCE)) {
            assertThat(input).as("schedule mapper resource exists").isNotNull();
            new XMLMapperBuilder(input, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 71L);
        params.put("userId", 9L);
        params.put("loginCode", "tester");
        params.put("scheduleIds", Arrays.asList(1L));
        params.put("userIds", Arrays.asList(1L));
        return configuration.getMappedStatement("ScheduleDAO." + id).getBoundSql(params).getSql();
    }
}
