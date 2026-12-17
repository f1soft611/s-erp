package egovframework.let.sales.calendar.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

import egovframework.let.sales.calendar.domain.model.SalesCalendarSearchVO;

/** 기존 SalesDeliveryPlanMapperTest와 같은 방식: Mapper XML을 파싱해 SQL 계약을 검사한다(DB 연결 없음). */
class SalesCalendarMapperTest {
    private static final String RESOURCE =
            "egovframework/mapper/let/sales/calendar/EgovSalesCalendar_SQL_postgresql.xml";

    @Test
    void parsesAllStatements() throws Exception {
        Configuration configuration = parse();
        for (String id : Arrays.asList("selectPlanEvents", "selectOrderDueEvents", "selectPlanEvent",
                "selectOrderDueEvent", "selectLinkedDeliveries", "selectPlansOfOrderLine")) {
            assertThat(configuration.hasStatement("SalesCalendarDAO." + id)).as(id).isTrue();
        }
    }

    @Test
    void planEventsAreTenantScopedAndAggregateWithoutFanOut() throws Exception {
        String sql = normalize(searchSql(parse(), "selectPlanEvents"));
        assertThat(sql).contains("pd.tenant_id = ?", "ph.use_at = 'Y'", "oh.use_at = 'Y'",
                        "dh.use_at = 'Y'", "sh.use_at = 'Y'",
                        "COUNT(*) FILTER (WHERE d.revenue_closed_at IS NOT NULL)",
                        "SUM(d.delivery_qty)", "GROUP BY d.sales_delivery_plan_detail_id")
                .doesNotContain("${")
                // 명세서·납품은 서브쿼리/EXISTS로만 연결한다(조인하면 수량이 중복 집계된다).
                .doesNotContain("JOIN tb_sales_statement_dt")
                .doesNotContain("JOIN tb_sales_delivery_dt");
        assertThat(sql).contains("EXISTS (SELECT 1 FROM tb_sales_statement_dt s");
    }

    @Test
    void customerFilterSearchesNameAndCodeInBothQueries() throws Exception {
        for (String id : Arrays.asList("selectPlanEvents", "selectOrderDueEvents")) {
            String sql = normalize(searchSql(parse(), id));
            assertThat(sql).as(id).contains("c.customer_name ILIKE", "c.customer_code ILIKE")
                    .doesNotContain("oh.customer_id = ?");
        }
    }

    @Test
    void unifiedKeywordSearchesCustomerItemOrderAndPlanNo() throws Exception {
        String plan = normalize(searchSql(parse(), "selectPlanEvents"));
        assertThat(plan).contains("c.customer_name ILIKE '%' || ? || '%'", "m.material_name ILIKE '%' || ? || '%'",
                "oh.order_no ILIKE '%' || ? || '%'", "ph.plan_no ILIKE '%' || ? || '%'");
        // 수주납기에는 출하계획 헤더 별칭(ph)이 없으므로 계획번호 조건이 들어가면 안 된다.
        String due = normalize(searchSql(parse(), "selectOrderDueEvents"));
        assertThat(due).contains("c.customer_name ILIKE '%' || ? || '%'", "m.material_name ILIKE '%' || ? || '%'",
                "oh.order_no ILIKE '%' || ? || '%'").doesNotContain("ph.plan_no");
    }

    @Test
    void planEventsCarryPlanHeaderIdForCommentsAndHistory() throws Exception {
        String plan = normalize(searchSql(parse(), "selectPlanEvents"));
        assertThat(plan).contains("ph.sales_delivery_plan_id AS salesDeliveryPlanId");
    }

    @Test
    void eventsCarryMaterialIdAndOnhandAsSubqueryNotJoin() throws Exception {
        for (String id : Arrays.asList("selectPlanEvents", "selectOrderDueEvents")) {
            String sql = normalize(searchSql(parse(), id));
            assertThat(sql).as(id).contains("AS materialId", "AS onhandQty",
                    "SELECT COALESCE(SUM(oh2.stock_qty), 0) FROM tb_stock_onhand oh2", "oh2.tenant_id = ")
                    .doesNotContain("JOIN tb_stock_onhand");
        }
    }

    @Test
    void itemStockQueriesAreTenantScopedAndExcludeReversals() throws Exception {
        Configuration configuration = parse();
        String onhand = normalize(mapSql(configuration, "selectOnhandByWarehouse"));
        assertThat(onhand).contains("o.tenant_id = ?", "o.material_id = ?", "GROUP BY w.warehouse_id, w.warehouse_name", "HAVING SUM(o.stock_qty) != 0")
                .doesNotContain("${");
        String moves = normalize(mapSql(configuration, "selectRecentMovements"));
        assertThat(moves).contains("l.tenant_id = ?", "l.material_id = ?", "l.io_type = ?", "l.io_sign = ?",
                        "l.reverse_ledger_id IS NULL",
                        "NOT EXISTS (SELECT 1 FROM tb_stock_ledger r WHERE r.reverse_ledger_id = l.stock_ledger_id",
                        "ORDER BY l.posting_dt DESC, l.stock_ledger_id DESC", "LIMIT ?")
                .doesNotContain("${");
        String incoming = normalize(mapSql(configuration, "selectIncomingOrders"));
        assertThat(incoming).contains("od.tenant_id = ?", "od.material_id = ?", "oh.use_at = 'Y'",
                        "od.receipt_close_at = 'N'", "rh.use_at = 'Y'", "HAVING od.order_qty - COALESCE(SUM(rd.receipt_qty), 0) > 0")
                .doesNotContain("${");
    }

    @Test
    void orderDueEventsUseLineDeliveryDateOnly() throws Exception {
        String sql = normalize(searchSql(parse(), "selectOrderDueEvents"));
        assertThat(sql).contains("od.delivery_dt IS NOT NULL", "od.tenant_id = ?", "oh.use_at = 'Y'",
                        "EXISTS (SELECT 1 FROM tb_sales_delivery_plan_dt")
                .doesNotContain("oh.delivery_dt")
                .doesNotContain("${");
    }

    @Test
    void authorQueriesJoinLoginAccountAndAreTenantScoped() throws Exception {
        Configuration configuration = parse();
        for (String id : Arrays.asList("selectPlanAuthor", "selectOrderAuthor")) {
            String sql = normalize(mapSql(configuration, id));
            assertThat(sql).as(id).contains("AS createdByName", "AS createdByProfileImage", "AS createdAt",
                    "JOIN tb_login_account la", "la.tenant_id = ", "tenant_id = ?").doesNotContain("${");
        }
        assertThat(normalize(mapSql(configuration, "selectPlanAuthor"))).contains("FROM tb_sales_delivery_plan_hd");
        assertThat(normalize(mapSql(configuration, "selectOrderAuthor"))).contains("FROM tb_sales_order_hd");
    }

    @Test
    void detailQueriesAreTenantScoped() throws Exception {
        Configuration configuration = parse();
        for (String id : Arrays.asList("selectPlanEvent", "selectOrderDueEvent", "selectLinkedDeliveries",
                "selectPlansOfOrderLine")) {
            String sql = normalize(mapSql(configuration, id));
            assertThat(sql).as(id).contains("tenant_id = ?").doesNotContain("${");
        }
    }

    private Configuration parse() throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream input = Resources.getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(input, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        return configuration;
    }

    private String searchSql(Configuration configuration, String id) {
        SalesCalendarSearchVO search = new SalesCalendarSearchVO();
        search.setTenantId(71L);
        search.setStartDate("2026-12-01");
        search.setEndDate("2026-12-31");
        search.setCustomerKeyword("에프원");
        search.setItemKeyword("제품");
        search.setOrderNo("SO-1");
        search.setKeyword("통합");
        BoundSql bound = configuration.getMappedStatement("SalesCalendarDAO." + id).getBoundSql(search);
        return bound.getSql();
    }

    private String mapSql(Configuration configuration, String id) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 71L);
        params.put("eventId", 600L);
        params.put("materialId", 9L);
        params.put("ioType", "PURCHASE_RECEIPT");
        params.put("ioSign", 1);
        params.put("limit", 5);
        return configuration.getMappedStatement("SalesCalendarDAO." + id).getBoundSql(params).getSql();
    }

    private String normalize(String sql) {
        return sql.replaceAll("\\s+", " ");
    }

    @Test
    void hasPlanIgnoresPlansWithoutDateAndCancelledOrdersAreNotLate() throws Exception {
        String due = normalize(searchSql(parse(), "selectOrderDueEvents"));
        // 계획일 미정(NULL) 계획만 있는 라인은 '계획 있음'으로 치지 않는다(그 계획은 칩으로 나오지 않으므로).
        assertThat(due).contains("p.plan_dt IS NOT NULL").contains("oh.status = '취소'");
        // 계획 칩은 자기 수주 라인의 납기·수량을 함께 읽어 납기 지연을 직접 판정한다.
        String plan = normalize(searchSql(parse(), "selectPlanEvents"));
        assertThat(plan).contains("AS orderDueDt", "AS orderShippedQty", "AS orderClosed", "oh.status = '취소'");
    }

    @Test
    void deliveryAggregateIsLimitedToThePeriodAndWarehousesAreGroupedById() throws Exception {
        String plan = normalize(searchSql(parse(), "selectPlanEvents"));
        // 출하 집계는 조회 기간 안의 계획 상세만 대상으로 한다(테넌트 전체 납품을 매번 집계하지 않는다).
        assertThat(plan).contains("pp.plan_dt BETWEEN CAST(? AS DATE) AND CAST(? AS DATE)");
        String stock = normalize(searchSql(parse(), "selectOnhandByWarehouse"));
        assertThat(stock).contains("GROUP BY w.warehouse_id");
    }
}
