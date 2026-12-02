package egovframework.com.common.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.HashMap;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class CommonShareMapperXmlTest {

    private static final String RESOURCE = "egovframework/mapper/com/common/CommonShare_SQL_postgresql.xml";

    private Configuration parse() throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream in = Resources.getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(in, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        return configuration;
    }

    private String sql(Configuration c, String id) {
        return c.getMappedStatement("CommonShareDAO." + id).getBoundSql(new HashMap<String, Object>()).getSql();
    }

    @Test
    void allDaoStatementsExist() throws Exception {
        Configuration c = parse();
        for (String id : new String[] {"insertShare", "selectShareByToken", "selectShareById",
                "selectShareListByDocument", "cancelShare", "reserveAttempt", "resetFailures", "insertAccessLog",
                "closeExpiredShares", "countActiveShares"}) {
            assertThat(c.hasStatement("CommonShareDAO." + id)).as(id).isTrue();
        }
    }

    @Test
    void tenantScopedStatementsFilterByTenantAndListOmitsPayload() throws Exception {
        Configuration c = parse();
        for (String id : new String[] {"selectShareById", "selectShareListByDocument", "cancelShare"}) {
            assertThat(sql(c, id)).as(id).contains("tenant_id");
        }
        assertThat(sql(c, "selectShareListByDocument")).doesNotContain("payload").doesNotContain("code_hash");
    }

    @Test
    void attemptIsReservedAtomicallyOnlyWhileNotLocked() throws Exception {
        String sql = sql(parse(), "reserveAttempt");
        assertThat(sql).contains("fail_count + 1").contains("RETURNING fail_count");
        assertThat(sql).containsPattern("WHERE\\s+share_id\\s*=\\s*\\?\\s+AND\\s*\\(locked_until IS NULL OR locked_until &lt;= \\?\\)"
                .replace("&lt;", "<"));
    }

    @Test
    void externalShareLookupsExcludeInternalLinks() throws Exception {
        Configuration c = parse();
        for (String id : new String[] {"selectShareByToken", "selectShareById",
                "selectShareListByDocument", "closeExpiredShares", "countActiveShares", "cancelShare"}) {
            assertThat(sql(c, id)).as(id).contains("link_scope = 'EXTERNAL'");
        }
    }
}
