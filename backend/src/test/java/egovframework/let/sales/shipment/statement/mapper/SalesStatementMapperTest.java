package egovframework.let.sales.shipment.statement.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class SalesStatementMapperTest {
    private static final String RESOURCE =
            "egovframework/mapper/let/sales/shipment/statement/EgovSalesStatement_SQL_postgresql.xml";

    @Test
    void selectHeaderReturnsCustomerMailAddressFromTheTenantScopedCustomerMaster() throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(input, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 71L);
        params.put("salesStatementId", 100L);
        String sql = configuration.getMappedStatement("SalesStatementDAO.selectHeader")
                .getBoundSql(params).getSql();
        assertThat(sql).contains("customerEmailAddress", "tb_customer_info", "email_address");
        assertThat(sql).containsPattern("tb_customer_info\\s+ci\\s+ON\\s+ci\\.tenant_id\\s*=\\s*h\\.tenant_id");
    }

    @Test
    void statementDetail_exposesStockPending() throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(input, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 71L);
        params.put("salesStatementId", 100L);
        params.put("salesDeliveryId", 15L);
        params.put("salesDeliveryDetailIds", Arrays.asList(21L, 22L));
        params.put("from", java.time.LocalDate.of(2026, 11, 1));
        params.put("to", java.time.LocalDate.of(2026, 11, 30));
        params.put("keyword", "");
        for (String id : new String[] { "selectDetails", "selectStatus" }) {
            String sql = configuration.getMappedStatement("SalesStatementDAO." + id)
                    .getBoundSql(params).getSql();
            assertThat(sql).as(id).contains("AS \"stockPending\"", "dd.stock_status = 'PENDING'");
            // 1:1 LEFT JOIN(테넌트 범위) 위에서만 계산해 행이 늘지 않는다.
            assertThat(sql).as(id).containsPattern(
                    "LEFT JOIN tb_sales_delivery_dt dd ON dd\\.sales_delivery_detail_id = (sd|d)\\.sales_delivery_detail_id\\s+AND dd\\.tenant_id = (sd|d)\\.tenant_id");
        }
        // 발행 대상 선정은 재고 미처리 여부와 무관해야 한다(경고만, 차단 아님).
        for (String id : new String[] { "selectSources", "selectAvailableDetailIdsByDelivery", "lockDeliveryDetails" }) {
            assertThat(configuration.getMappedStatement("SalesStatementDAO." + id)
                    .getBoundSql(params).getSql()).as(id).doesNotContain("stock_status");
        }
    }

    @Test
    void statementMapperScopesGroupedLineSnapshotsAndExcludesIssuedTargets() throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(RESOURCE)) {
            assertThat(input).as("statement mapper resource").isNotNull();
            new XMLMapperBuilder(input, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 71L);
        params.put("salesDeliveryId", 15L);
        params.put("salesStatementId", 100L);
        params.put("salesDeliveryDetailIds", Arrays.asList(21L, 22L));
        params.put("keyword", "");
        for (String id : new String[] { "selectHeader", "selectDetails", "selectStatus",
                "selectSources", "selectAvailableDetailIdsByDelivery", "lockDelivery",
                "lockDeliveryDetails", "existsActiveLine", "insertHeader", "insertDetails",
                "updateHeader", "clearSourceDetailLinks", "deleteHeader" }) {
            BoundSql sql = configuration.getMappedStatement("SalesStatementDAO." + id)
                    .getBoundSql(params);
            assertThat(sql.getSql()).as(id).containsIgnoringCase("tenant_id");
        }
        String header = configuration.getMappedStatement("SalesStatementDAO.insertHeader")
                .getBoundSql(params).getSql();
        assertThat(header).contains("t.president_name", "t.address", "c.business_no",
                "supplier_stamp_image", "t.stamp_image");
        // 헤더 합계는 SQL 합산이 아니라 서비스가 deliveryTotal 규칙으로 계산해 넘긴 값을 저장한다.
        assertThat(header).doesNotContain("SUM(d.total_amt)");
        assertThat(configuration.getMappedStatement("SalesStatementDAO.insertHeader").getBoundSql(params)
                .getParameterMappings()).extracting(mapping -> mapping.getProperty()).contains("totalAmt");
        String detail = configuration.getMappedStatement("SalesStatementDAO.insertDetails")
                .getBoundSql(params).getSql();
        assertThat(detail).contains("sales_delivery_detail_id", "d.delivery_qty", "d.unit_price",
                "d.supply_amt", "d.vat_amt", "d.total_amt", "m.material_spec");
        String lockLines = configuration.getMappedStatement("SalesStatementDAO.lockDeliveryDetails")
                .getBoundSql(params).getSql();
        assertThat(lockLines).contains("d.sales_delivery_detail_id", "d.total_amt", "h.tenant_id = ?", "FOR UPDATE OF h, d");
        String activeLine = configuration.getMappedStatement("SalesStatementDAO.existsActiveLine")
                .getBoundSql(params).getSql();
        assertThat(activeLine).contains("sales_delivery_detail_id = ?", "use_at = 'Y'");
        String sources = configuration.getMappedStatement("SalesStatementDAO.selectSources")
                .getBoundSql(params).getSql();
        assertThat(sources).contains("salesDeliveryDetailIds", "revenue_closed_at IS NULL",
                "NOT EXISTS", "tb_sales_statement_dt", "tb_sales_statement_hd");
        Map<String, Object> filtered = new HashMap<String, Object>(params);
        filtered.put("deliveryDtFrom", java.time.LocalDate.of(2026, 11, 1));
        filtered.put("deliveryDtTo", java.time.LocalDate.of(2026, 11, 30));
        filtered.put("deliveryType", "ORDER");
        filtered.put("deliveryNo", "SD");
        filtered.put("customerKeyword", "C1");
        filtered.put("materialKeyword", "M1");
        String filteredSources = configuration.getMappedStatement("SalesStatementDAO.selectSources")
                .getBoundSql(filtered).getSql();
        assertThat(filteredSources).contains("h.delivery_dt BETWEEN", "h.delivery_type = ?",
                "h.delivery_no ILIKE", "c.customer_code ILIKE", "EXISTS", "tb_material_info");
        assertThat(sources).doesNotContain("h.delivery_dt BETWEEN", "tb_material_info");
        String read = configuration.getMappedStatement("SalesStatementDAO.selectHeader")
                .getBoundSql(params).getSql();
        assertThat(read).contains("h.supplier_name", "h.customer_name", "COALESCE(h.supplier_stamp_image, t.stamp_image)",
                "t.tenant_id = h.tenant_id", "h.use_at = 'Y'",
                "delivery.customer_id AS \"customerId\"",
                "delivery.sales_delivery_id = h.sales_delivery_id",
                "delivery.tenant_id = h.tenant_id")
                .doesNotContain("h.customer_id AS \"customerId\"");
        String readDetails = configuration.getMappedStatement("SalesStatementDAO.selectDetails")
                .getBoundSql(params).getSql();
        assertThat(readDetails).contains("salesDeliveryDetailId", "sourceDeliveryNo", "sourceDeliveryDt");
    }
}
