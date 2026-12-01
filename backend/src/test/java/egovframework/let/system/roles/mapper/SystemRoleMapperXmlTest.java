package egovframework.let.system.roles.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

import egovframework.let.system.roles.domain.model.SystemRoleSearchConditionVO;

class SystemRoleMapperXmlTest {

    private static final String RESOURCE = "egovframework/mapper/let/system/roles/EgovSystemRole_SQL_postgresql.xml";

    private String listSql(boolean exclude) throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream in = Resources.getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(in, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        SystemRoleSearchConditionVO condition = new SystemRoleSearchConditionVO();
        condition.setTenantId(1L);
        condition.setExcludePlatformAdmin(exclude);
        return configuration.getMappedStatement("SystemRoleDAO.selectRoleList").getBoundSql(condition).getSql()
                .replaceAll("\\s+", " ");
    }

    private String sql(String id, java.util.Map<String, Object> params) throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream in = Resources.getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(in, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        return configuration.getMappedStatement("SystemRoleDAO." + id).getBoundSql(params).getSql()
                .replaceAll("\\s+", " ");
    }

    @Test
    void roleUserListsExcludeProtectedAccountsOnlyWhenRequestedAndBindTheCode() throws Exception {
        for (String id : new String[] { "selectAssignedRoleUsers", "selectUnassignedRoleUsers" }) {
            java.util.Map<String, Object> on = new java.util.HashMap<String, Object>();
            on.put("excludeProtectedAccounts", true);
            java.util.Map<String, Object> off = new java.util.HashMap<String, Object>();
            off.put("excludeProtectedAccounts", false);
            assertThat(sql(id, on)).as(id).contains("TRIM(pr.role_code) = ?").doesNotContain("PLATFORM_ADMIN");
            assertThat(sql(id, off)).as(id).doesNotContain("pr.role_code");
        }
        assertThat(sql("countProtectedRoleHolder", new java.util.HashMap<String, Object>()))
                .contains("TRIM(r.role_code) = ?").doesNotContain("PLATFORM_ADMIN");
    }

    @Test
    void listExcludesPlatformAdminOnlyWhenRequested() throws Exception {
        assertThat(listSql(true)).contains("TRIM(r.role_code) <> 'PLATFORM_ADMIN'");
        assertThat(listSql(false)).doesNotContain("PLATFORM_ADMIN");
    }
}
