package egovframework.com.common.domain.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class CommentOwnerMapperContractTest {
    private static final String RESOURCE = "egovframework/mapper/com/common/CommentOwner_SQL_postgresql.xml";
    private Configuration configuration;

    @BeforeEach
    void parseMapper() throws Exception {
        configuration = new Configuration();
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(RESOURCE)) {
            assertThat(stream).as("comment owner mapper resource").isNotNull();
            new XMLMapperBuilder(stream, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
    }

    @Test
    void workStandardCommentOwnerLookupIsTenantScoped() {
        Map<String, Object> parameters = new HashMap<String, Object>();
        parameters.put("ownerType", "WORK_STANDARD");
        parameters.put("tenantId", 7L);
        parameters.put("ownerId", 12L);

        BoundSql bound = configuration.getMappedStatement("CommentOwnerDAO.selectOwnerExists").getBoundSql(parameters);
        String sql = bound.getSql().replaceAll("\\s+", " ").trim();

        assertThat(sql).contains("FROM tb_co_work_standard_hd")
                .contains("tenant_id = ? AND work_standard_id = ?")
                .doesNotContain("SELECT 1 WHERE FALSE");
        assertThat(bound.getParameterMappings()).extracting("property").containsExactly("tenantId", "ownerId");
    }

    @Test
    void purchaseOutboundCommentOwnerLookupIsTenantScoped() {
        Map<String, Object> parameters = new HashMap<String, Object>();
        parameters.put("ownerType", "PURCHASE_OUTBOUND");
        parameters.put("tenantId", 7L);
        parameters.put("ownerId", 12L);

        BoundSql bound = configuration.getMappedStatement("CommentOwnerDAO.selectOwnerExists").getBoundSql(parameters);
        String sql = bound.getSql().replaceAll("\\s+", " ").trim();

        assertThat(sql).contains("FROM tb_purchase_outbound_hd")
                .contains("tenant_id = ? AND purchase_outbound_id = ?")
                .doesNotContain("SELECT 1 WHERE FALSE");
        assertThat(bound.getParameterMappings()).extracting("property").containsExactly("tenantId", "ownerId");
    }

    @Test
    void productionPackageCommentOwnerLookupIsTenantScoped() {
        Map<String, Object> parameters = new HashMap<String, Object>();
        parameters.put("ownerType", "PRODUCTION_PACKAGE");
        parameters.put("tenantId", 7L);
        parameters.put("ownerId", 12L);

        BoundSql bound = configuration.getMappedStatement("CommentOwnerDAO.selectOwnerExists").getBoundSql(parameters);
        String sql = bound.getSql().replaceAll("\\s+", " ").trim();

        assertThat(sql).contains("FROM tb_production_package_dt")
                .contains("tenant_id = ? AND production_package_id = ?")
                .doesNotContain("SELECT 1 WHERE FALSE");
        assertThat(bound.getParameterMappings()).extracting("property").containsExactly("tenantId", "ownerId");
    }
}
