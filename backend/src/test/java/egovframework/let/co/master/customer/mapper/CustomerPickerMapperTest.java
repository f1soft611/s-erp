package egovframework.let.co.master.customer.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class CustomerPickerMapperTest {

    private Configuration configuration;

    @BeforeEach
    void parseMapper() throws Exception {
        String resource = "egovframework/mapper/let/co/master/customer/CustomerInfo_SQL_postgresql.xml";
        configuration = new Configuration();
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(resource)) {
            assertThat(stream).isNotNull();
            new XMLMapperBuilder(stream, configuration, resource, configuration.getSqlFragments()).parse();
        }
    }

    private String listSql(Map<String, Object> params) {
        return configuration.getMappedStatement("CustomerInfoDAO.selectCustomerPickerList").getBoundSql(params)
                .getSql().replaceAll("\\s+", " ").trim();
    }

    private static Map<String, Object> params(Object... keyValues) {
        Map<String, Object> map = new HashMap<>();
        for (int i = 0; i < keyValues.length; i += 2) {
            map.put((String) keyValues[i], keyValues[i + 1]);
        }
        return map;
    }

    @Test
    void isTenantScopedUsesOnlyActiveCustomersAndLimitsAndOrdersByCode() {
        String sql = listSql(params("tenantId", 1L, "limit", 1000));

        assertThat(sql).contains("c.tenant_id = ?", "c.use_at = 'Y'", "ORDER BY c.customer_code ASC, c.customer_id ASC", "LIMIT ?");
        assertThat(sql).doesNotContain("ILIKE", "c.business_kind1 = ?", "k1.system_code = ?");
    }

    @Test
    void classificationConditionsAreAddedOnlyWhenGiven() {
        assertThat(listSql(params("tenantId", 1L, "limit", 5, "businessKind1", 6L))).contains("c.business_kind1 = ?");
        assertThat(listSql(params("tenantId", 1L, "limit", 5, "businessKind1SystemCode", "SALES")))
                .contains("k1.system_code = ?").doesNotContain("c.business_kind1 = ?");
    }

    @Test
    void theKeywordSearchesCodeNameAbbreviationEnglishNameAndPresident() {
        String sql = listSql(params("tenantId", 1L, "limit", 5, "keyword", "소프트"));

        assertThat(sql).contains("c.customer_code ILIKE", "c.customer_name, '') ILIKE", "c.cust_name_abbr, '') ILIKE",
                "c.cust_name_eng, '') ILIKE", "c.president_name, '') ILIKE");
        assertThat(sql).doesNotContain("regexp_replace");
    }

    @Test
    void theBusinessNumberIsComparedByDigitsOnlyWhenTheKeywordHasDigits() {
        String sql = listSql(params("tenantId", 1L, "limit", 5, "keyword", "303-86", "keywordDigits", "30386"));

        assertThat(sql).contains("regexp_replace(COALESCE(c.business_no, ''), '[^0-9]', '', 'g') LIKE");
    }

    @Test
    void kind1OptionsAreActiveLevelOneRowsOfTheTenantInSortOrder() {
        String sql = configuration.getMappedStatement("CustomerInfoDAO.selectCustomerPickerKind1Options")
                .getBoundSql(1L).getSql().replaceAll("\\s+", " ").trim();

        assertThat(sql).contains("FROM tb_cls_partner", "tenant_id = ?", "partner_cls_lvl = 1", "use_at = 'Y'",
                "ORDER BY sort_seq ASC, partner_cls_id ASC");
    }
}
