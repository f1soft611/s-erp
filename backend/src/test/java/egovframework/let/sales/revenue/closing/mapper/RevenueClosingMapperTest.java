package egovframework.let.sales.revenue.closing.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class RevenueClosingMapperTest {
    private static final String RESOURCE =
            "egovframework/mapper/let/sales/revenue/closing/EgovRevenueClosing_SQL_postgresql.xml";

    @Test
    void closingDetail_exposesStockPending() throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(input, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 9L);
        params.put("deliveryDtFrom", LocalDate.of(2026, 11, 1));
        params.put("deliveryDtTo", LocalDate.of(2026, 11, 30));
        params.put("keyword", "");
        params.put("salesDeliveryDetailIds", Arrays.asList(21L));
        String sql = configuration.getMappedStatement("RevenueClosingDAO.selectDetails")
                .getBoundSql(params).getSql();
        assertThat(sql).contains("AS \"stockPending\"", "d.stock_status = 'PENDING'");
        boolean hasField = false;
        for (java.lang.reflect.Field field : egovframework.let.sales.revenue.closing.domain.model
                .RevenueClosingDetailVO.class.getDeclaredFields()) {
            hasField |= "stockPending".equals(field.getName()) && field.getType() == boolean.class;
        }
        assertThat(hasField).as("RevenueClosingDetailVO.stockPending").isTrue();
        // 마감 대상 잠금은 재고 미처리 여부와 무관해야 한다(경고만, 차단 아님).
        assertThat(configuration.getMappedStatement("RevenueClosingDAO.lockDetailsForClosing")
                .getBoundSql(params).getSql()).doesNotContain("stock_status");
    }

    @Test
    void detailsAndSummaryUseExplicitLineClosureAndSameSearchScope() throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(RESOURCE)) {
            assertThat(input).as("revenue closing mapper resource").isNotNull();
            new XMLMapperBuilder(input, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }

        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 9L);
        params.put("deliveryDtFrom", LocalDate.of(2026, 11, 1));
        params.put("deliveryDtTo", LocalDate.of(2026, 11, 30));
        params.put("keyword", "gear");
        params.put("customerIds", Arrays.asList(21L, 34L));
        BoundSql details = configuration.getMappedStatement("RevenueClosingDAO.selectDetails")
                .getBoundSql(params);
        BoundSql summaries = configuration.getMappedStatement("RevenueClosingDAO.selectCustomerSummaries")
                .getBoundSql(params);

        assertThat(details.getSql())
                .contains("h.tenant_id = ?", "h.use_at = 'Y'", "h.delivery_dt BETWEEN",
                        "h.customer_id IN", "d.revenue_closed_at IS NULL", "CASE")
                .contains("h.sales_delivery_id AS \"salesDeliveryId\"")
                .contains("AS \"closingStatus\"", "AS \"detailStatus\"")
                .contains("order_no", "material_code", "material_name");
        assertThat(summaries.getSql())
                .contains("h.tenant_id = ?", "h.use_at = 'Y'", "h.delivery_dt BETWEEN",
                        "h.customer_id IN", "COUNT(*)",
                        "d.revenue_closed_at IS NULL", "GROUP BY h.customer_id")
                .doesNotContain("tb_sales_statement_hd", "COUNT(DISTINCT h.sales_delivery_id)");
        assertThat(details.getParameterMappings()).hasSizeGreaterThan(5);
        assertThat(summaries.getParameterMappings()).hasSizeGreaterThan(5);
    }
}
