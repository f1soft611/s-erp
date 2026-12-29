package egovframework.let.system.tenants.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class SystemTenantDbMapperTest {

    @Test
    void listMarksTheConnectedDatabaseAsCentralAndListsItFirst() throws Exception {
        String resource = "egovframework/mapper/let/system/tenants/SystemTenantDb_SQL_postgresql.xml";
        Configuration configuration = new Configuration();
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(resource)) {
            assertThat(stream).isNotNull();
            new XMLMapperBuilder(stream, configuration, resource, configuration.getSqlFragments()).parse();
        }

        String sql = configuration.getMappedStatement("SystemTenantDbDAO.selectTenantDbList")
                .getBoundSql(null).getSql().replaceAll("\\s+", " ").trim();

        assertThat(sql).contains("FROM tb_system_tenant_db")
                .contains("(db_name = current_database()) AS central")
                .contains("ORDER BY central DESC, tenant_code");
    }
}
