package egovframework.com.common.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.HashMap;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class CommonShortLinkMapperXmlTest {
    @Test
    void registersStatementsAndUsesAtomicTokenConflictHandling() throws Exception {
        String resource = "egovframework/mapper/com/common/CommonShortLink_SQL_postgresql.xml";
        Configuration configuration = new Configuration();
        try (InputStream input = Resources.getResourceAsStream(resource)) {
            new XMLMapperBuilder(input, configuration, resource, configuration.getSqlFragments()).parse();
        }
        assertThat(configuration.hasStatement("CommonShortLinkDAO.findByCode")).isTrue();
        assertThat(configuration.getMappedStatement("CommonShortLinkDAO.insertInternal")
                .getBoundSql(new HashMap<String, Object>()).getSql())
                .contains("ON CONFLICT (share_token) DO NOTHING")
                .contains("'INTERNAL'");
    }
}
