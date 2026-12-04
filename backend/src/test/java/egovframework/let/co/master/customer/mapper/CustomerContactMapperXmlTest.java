package egovframework.let.co.master.customer.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.Collections;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

/** 거래처담당자 매퍼가 등록되고, 모든 조회·변경 구문이 테넌트·거래처(·담당자)로 범위가 제한되는지 확인한다. */
class CustomerContactMapperXmlTest {
    private static final String RESOURCE =
            "egovframework/mapper/let/co/master/customer/CustomerContact_SQL_postgresql.xml";

    private static Configuration parseMapper() throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream stream = CustomerContactMapperXmlTest.class.getClassLoader().getResourceAsStream(RESOURCE)) {
            assertThat(stream).isNotNull();
            new XMLMapperBuilder(stream, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        return configuration;
    }

    private static String sql(Configuration configuration, String id) {
        BoundSql bound = configuration.getMappedStatement("CustomerContactDAO." + id)
                .getBoundSql(Collections.emptyMap());
        return bound.getSql().replaceAll("\\s+", " ").trim();
    }

    @Test
    void mapperRegistersAllContactStatements() throws Exception {
        Configuration configuration = parseMapper();
        assertThat(configuration.hasStatement("CustomerContactDAO.selectContactList")).isTrue();
        assertThat(configuration.hasStatement("CustomerContactDAO.selectContactById")).isTrue();
        assertThat(configuration.hasStatement("CustomerContactDAO.insertContact")).isTrue();
        assertThat(configuration.hasStatement("CustomerContactDAO.updateContact")).isTrue();
        assertThat(configuration.hasStatement("CustomerContactDAO.deleteContact")).isTrue();
    }

    @Test
    void listAndLookupQueriesAreScopedByTenantAndCustomerAndCarryTheCardImageColumn() throws Exception {
        Configuration configuration = parseMapper();
        assertThat(sql(configuration, "selectContactList")).contains("tenant_id = ?", "customer_id = ?", "card_image")
                .contains("ORDER BY sort_seq ASC, contact_id ASC");
        assertThat(sql(configuration, "selectContactById")).contains("card_image");
    }

    @Test
    void contactScopedStatementsAlwaysIncludeContactCustomerAndTenant() throws Exception {
        Configuration configuration = parseMapper();
        for (String id : new String[] {"selectContactById", "updateContact", "deleteContact"}) {
            assertThat(sql(configuration, id)).contains("contact_id = ?", "customer_id = ?", "tenant_id = ?");
        }
    }

    @Test
    void insertAndUpdateWriteTheSingleCardImageColumn() throws Exception {
        Configuration configuration = parseMapper();
        assertThat(sql(configuration, "insertContact")).contains("card_image").contains("RETURNING contact_id");
        assertThat(sql(configuration, "updateContact")).contains("card_image = ?");
    }
}
