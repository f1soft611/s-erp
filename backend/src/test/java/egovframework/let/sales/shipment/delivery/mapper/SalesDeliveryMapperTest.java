package egovframework.let.sales.shipment.delivery.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;
import java.util.stream.Collectors;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.mapping.ParameterMapping;
import org.apache.ibatis.type.JdbcType;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

class SalesDeliveryMapperTest {
    private static final String RESOURCE =
            "egovframework/mapper/let/sales/shipment/delivery/EgovSalesDelivery_SQL_postgresql.xml";

    @Test
    void runtimeResourcePatternLoadsAllShipmentMappersWithoutLegacyDuplicates() throws Exception {
        Configuration configuration = new Configuration();
        int count = 0;
        Resource[] resources = new PathMatchingResourcePatternResolver()
                .getResources("classpath*:/egovframework/mapper/**/*_postgresql.xml");
        for (Resource resource : resources) {
            if (!Arrays.asList("EgovSalesDelivery_SQL_postgresql.xml",
                    "EgovSalesDeliveryPlan_SQL_postgresql.xml",
                    "EgovSalesStatement_SQL_postgresql.xml").contains(resource.getFilename())) {
                continue;
            }
            String location = resource.getURL().toExternalForm();
            assertThat(location).contains("/sales/shipment/");
            try (InputStream input = resource.getInputStream()) {
                new XMLMapperBuilder(input, configuration, location, configuration.getSqlFragments()).parse();
            }
            count++;
        }
        assertThat(count).isEqualTo(3);
        assertThat(configuration.hasStatement("SalesDeliveryDAO.selectDelivery")).isTrue();
        assertThat(configuration.hasStatement("SalesDeliveryPlanDAO.selectPlanHeader")).isTrue();
        assertThat(configuration.hasStatement("SalesStatementDAO.selectHeader")).isTrue();
    }

    @Test
    void parsesAllDeliveryStatementsAndReturnsExpectedQueryAliases() throws Exception {
        Configuration configuration = parse();
        for (String id : Arrays.asList(
                "existsActiveCustomer", "existsActiveMaterial", "existsActiveWarehouse", "lockSourceOrder",
                "selectSourceOrderDetail", "selectSourceOrders", "insertDeliveryHeader",
                "insertDeliveryDetail", "selectDelivery", "lockDeliveryHeader",
                "selectDeliveryDetails", "adjustShippedQty", "updateDeliveryHeader",
                "deleteDeliveryDetails", "softDeleteDeliveryHeader", "selectDeliveryStatus")) {
            assertThat(configuration.hasStatement("SalesDeliveryDAO." + id)).as(id).isTrue();
        }

        String sourceOrders = normalize(sql(configuration, "selectSourceOrders").getSql());
        assertThat(sourceOrders).contains(
                "sales_order_id AS salesOrderId",
                "sales_order_detail_id AS salesOrderDetailId",
                "customer_id AS customerId",
                "material_id AS materialId",
                "remainingQty",
                "h.use_at = 'Y'",
                "LIMIT ?");
        String status = normalize(sql(configuration, "selectDeliveryStatus").getSql());
        assertThat(status).contains(
                "delivery_dt BETWEEN CAST(? AS date) AND CAST(? AS date)",
                "sales_delivery_detail_id AS salesDeliveryDetailId",
                "d.sales_order_id AS salesOrderId",
                "o.sales_order_id = d.sales_order_id",
                "COALESCE(h.created_by = ?, FALSE) AS writer",
                "ORDER BY h.delivery_dt DESC");
        String delivery = normalize(sql(configuration, "selectDelivery").getSql());
        assertThat(delivery).contains("string_agg(DISTINCT source_order.order_no",
                "source_detail.sales_delivery_id = h.sales_delivery_id",
                "u.user_nm AS createdByName",
                "la.profile_image AS createdByProfileImage",
                "to_char(h.created_at, 'YYYY-MM-DD HH24:MI') AS createdAt",
                "la.login_code = h.created_by",
                "la.tenant_id = h.tenant_id",
                "u.login_id = la.login_id",
                "u.tenant_id = la.tenant_id");
        assertThat(normalize(sql(configuration, "existsActiveCustomer").getSql()))
                .contains("use_at = 'Y'");
        assertThat(normalize(sql(configuration, "existsActiveMaterial").getSql()))
                .contains("delete_status = 'N'", "deleted_at IS NULL");
        assertThat(normalize(sql(configuration, "existsActiveWarehouse").getSql()))
                .contains("tenant_id = ?", "disuse_at = 'N'", "use_at = 'Y'");
    }

    @Test
    void bindsSourceReferencesWithExplicitBigintAndNumbersWithNumeric() throws Exception {
        Configuration configuration = parse();
        BoundSql header = sql(configuration, "insertDeliveryHeader");
        assertJdbcType(header, "salesOrderId", JdbcType.BIGINT);
        assertJdbcType(header, "totalAmt", JdbcType.NUMERIC);

        BoundSql detail = sql(configuration, "insertDeliveryDetail");
        assertJdbcType(detail, "deliveryType", JdbcType.VARCHAR);
        assertJdbcType(detail, "salesOrderId", JdbcType.BIGINT);
        assertJdbcType(detail, "salesOrderDetailId", JdbcType.BIGINT);
        assertJdbcType(detail, "deliveryQty", JdbcType.NUMERIC);
        assertJdbcType(detail, "unitPrice", JdbcType.NUMERIC);
        assertJdbcType(detail, "supplyAmt", JdbcType.NUMERIC);
        assertJdbcType(detail, "vatAmt", JdbcType.NUMERIC);
        assertJdbcType(detail, "totalAmt", JdbcType.NUMERIC);
    }

    @Test
    void deliveryDetailProvidesMaterialSpecificationForStatementPreview() throws Exception {
        assertThat(normalize(sql(parse(), "selectDeliveryDetails").getSql()))
                .contains("m.material_spec AS materialSpec");
    }

    @Test
    void planSourceQueriesUseDetailOwnershipAndOnlyPositiveDeliveryBalances() throws Exception {
        Configuration configuration = parse();
        String sourceRows = normalize(sql(configuration, "selectSourceOrders").getSql());
        assertThat(sourceRows).contains(
                "ph.sales_delivery_plan_id = pd.sales_delivery_plan_id",
                "h.sales_order_id = pd.sales_order_id",
                "d.sales_order_detail_id = pd.sales_order_detail_id",
                "pd.planned_qty > pd.delivered_qty")
                .doesNotContain("ph.sales_order_id", "OR EXISTS (");

        String sourceDetail = normalize(sql(configuration, "selectSourcePlanDetail").getSql());
        assertThat(sourceDetail).contains(
                "ph.sales_delivery_plan_id = pd.sales_delivery_plan_id",
                "pd.sales_order_id = ?", "od.sales_order_detail_id = pd.sales_order_detail_id",
                "m.material_name AS materialName", "m.material_code AS materialCode",
                "LEFT JOIN tb_material_info m", "m.tenant_id = od.tenant_id", "FOR UPDATE OF pd")
                .doesNotContain("ph.sales_order_id");
    }

    @Test
    void locksBothOrderAndDeliveryHeadersAndRetainsDeletedDeliveryReferences() throws Exception {
        Configuration configuration = parse();
        String orderLock = normalize(sql(configuration, "lockSourceOrder").getSql());
        assertThat(orderLock).contains("FOR UPDATE OF h", "h.tenant_id = ?", "h.use_at = 'Y'");

        String deliveryLock = normalize(sql(configuration, "lockDeliveryHeader").getSql());
        assertThat(deliveryLock).contains("FOR UPDATE OF h", "h.tenant_id = ?", "h.use_at = 'Y'");
        String delete = normalize(sql(configuration, "softDeleteDeliveryHeader").getSql());
        assertThat(delete).contains("use_at = 'N'");
        String adjustment = normalize(sql(configuration, "adjustShippedQty").getSql());
        assertThat(adjustment).contains("COALESCE(shipped_qty, 0) + ? >= 0");
    }

    @Test
    void sourceSearchRequiresPositiveBalanceWhileCounterUpdatesRetainWarnPolicy() throws Exception {
        Configuration configuration = parse();
        assertThat(normalize(sql(configuration, "selectSourceOrders").getSql()))
                .contains("pd.planned_qty > pd.delivered_qty", "pd.planned_qty - pd.delivered_qty AS remainingQty")
                .doesNotContain("over_delivery_policy = 'WARN'", "OR EXISTS (");
        for (String id : Arrays.asList("adjustShippedQty", "adjustPlanDeliveredQty")) {
            assertThat(normalize(sql(configuration, id).getSql()))
                    .contains("over_delivery_policy = 'WARN'", ">= 0", "? <= 0");
        }
    }

    @Test
    void sourceOrderSearchFiltersAreAppliedBeforeLimit() throws Exception {
        Configuration configuration = parse();
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 71L);
        params.put("limit", 200);
        params.put("keyword", "SO");
        params.put("orderDtFrom", "2026-11-01");
        params.put("orderDtTo", "2026-11-30");
        params.put("orderNo", "SO-7");
        params.put("customerKeyword", "C10");
        params.put("materialKeyword", "M20");
        params.put("planNo", "DP-2");
        params.put("planDtFrom", "2026-11-05");
        params.put("planDtTo", "2026-11-20");
        BoundSql bound = configuration.getMappedStatement("SalesDeliveryDAO.selectSourceOrders").getBoundSql(params);
        String query = normalize(bound.getSql());

        assertThat(query).contains(
                "h.tenant_id = ?",
                "h.order_dt BETWEEN CAST(? AS date) AND CAST(? AS date)",
                "h.order_no ILIKE '%' || ? || '%'",
                "c.customer_code ILIKE '%' || ? || '%' OR c.customer_name ILIKE '%' || ? || '%'",
                "m.material_code ILIKE '%' || ? || '%' OR m.material_name ILIKE '%' || ? || '%'",
                "ph.plan_no ILIKE '%' || ? || '%'",
                "pd.plan_dt >= CAST(? AS date)",
                "pd.plan_dt <= CAST(? AS date)",
                "pd.planned_qty > pd.delivered_qty",
                "LIMIT ?");
        assertThat(bound.getParameterMappings())
                .extracting(ParameterMapping::getProperty)
                .contains("keyword", "orderDtFrom", "orderDtTo", "orderNo", "customerKeyword",
                        "materialKeyword", "planNo", "planDtFrom", "planDtTo", "limit");
    }

    private Configuration parse() throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream input = Resources.getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(input, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        return configuration;
    }

    private BoundSql sql(Configuration configuration, String id) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 71L);
        params.put("id", 1L);
        params.put("salesOrderId", 300L);
        params.put("salesOrderDetailId", 400L);
        params.put("salesDeliveryId", 500L);
        params.put("deliveryNo", "SD-20261104-0001");
        params.put("deliveryDt", "2026-11-04");
        params.put("deliveryDtFrom", "2026-11-01");
        params.put("deliveryDtTo", "2026-11-30");
        params.put("deliveryType", "ORDER");
        params.put("customerId", 10L);
        params.put("materialId", 20L);
        params.put("lineNo", 1);
        params.put("deliveryQty", new java.math.BigDecimal("1.00"));
        params.put("unitPrice", new java.math.BigDecimal("2.00"));
        params.put("supplyAmt", new java.math.BigDecimal("2.00"));
        params.put("vatAmt", new java.math.BigDecimal("0.20"));
        params.put("totalAmt", new java.math.BigDecimal("2.20"));
        params.put("deltaQty", new java.math.BigDecimal("1.00"));
        params.put("keyword", "SO");
        params.put("limit", 200);
        params.put("updatedBy", "user01");
        params.put("createdBy", "user01");
        params.put("userId", "user01");
        return configuration.getMappedStatement("SalesDeliveryDAO." + id).getBoundSql(params);
    }

    private void assertJdbcType(BoundSql sql, String property, JdbcType jdbcType) {
        ParameterMapping mapping = sql.getParameterMappings().stream()
                .filter(item -> property.equals(item.getProperty()))
                .findFirst().get();
        assertThat(mapping.getJdbcType()).as(property).isEqualTo(jdbcType);
    }

    @Test
    void sourceOrderRowsAndDeliveryDetailsExposeSourceOrderTaxSettings() throws Exception {
        Configuration configuration = parse();
        assertThat(normalize(sql(configuration, "selectSourceOrders").getSql())).contains(
                "COALESCE(h.tax_type, 'TAXABLE') AS taxType",
                "COALESCE(h.vat_included_at, 'N') AS vatIncludedAt");
        assertThat(normalize(sql(configuration, "selectDeliveryDetails").getSql())).contains(
                "COALESCE(o.tax_type, 'TAXABLE') AS taxType",
                "COALESCE(o.vat_included_at, 'N') AS vatIncludedAt");
    }

    @Test
    void sourceOrderAndDeliveryDetailVosTreatMissingTaxSettingsAsTaxableExcluded() {
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliverySourceOrderVO source =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliverySourceOrderVO();
        assertThat(source.getTaxType()).isEqualTo("TAXABLE");
        assertThat(source.getVatIncludedAt()).isEqualTo("N");
        source.setTaxType("ZERO_RATED");
        source.setVatIncludedAt("Y");
        assertThat(source.getTaxType()).isEqualTo("ZERO_RATED");
        assertThat(source.getVatIncludedAt()).isEqualTo("Y");

        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailVO detail =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailVO();
        assertThat(detail.getTaxType()).isEqualTo("TAXABLE");
        assertThat(detail.getVatIncludedAt()).isEqualTo("N");
        detail.setTaxType("EXEMPT");
        assertThat(detail.getTaxType()).isEqualTo("EXEMPT");
    }

    @Test
    void lotChildStatementsExistAndBindCompositeKeyColumns() throws Exception {
        Configuration configuration = parse();
        for (String id : Arrays.asList("insertDeliveryLot", "selectDeliveryLots",
                "deleteDeliveryLots", "updateDetailStock")) {
            assertThat(configuration.hasStatement("SalesDeliveryDAO." + id)).as(id).isTrue();
        }
        Map<String, Object> params = new HashMap<String, Object>();
        BoundSql insert = configuration.getMappedStatement("SalesDeliveryDAO.insertDeliveryLot")
                .getBoundSql(params);
        String insertSql = normalize(insert.getSql());
        assertThat(insertSql).contains("INSERT INTO tb_sales_delivery_lot_dt",
                "sales_delivery_detail_id", "sales_delivery_id", "tenant_id", "warehouse_id",
                "lot_seq", "location_code", "lot_id", "delivery_qty");
        assertJdbcType(insert, "warehouseId", JdbcType.BIGINT);
        assertJdbcType(insert, "lotId", JdbcType.BIGINT);
        assertJdbcType(insert, "deliveryQty", JdbcType.NUMERIC);

        String select = normalize(configuration.getMappedStatement("SalesDeliveryDAO.selectDeliveryLots")
                .getBoundSql(params).getSql());
        assertThat(select).contains("lt.sales_delivery_detail_id AS salesDeliveryDetailId",
                "lt.lot_seq AS lotSeq", "ml.lot_no AS lotNo", "ml.expire_dt AS expireDt",
                "lt.delivery_qty AS deliveryQty", "tb_material_lot ml",
                "lt.sales_delivery_id = ?", "lt.tenant_id = ?", "ml.tenant_id = lt.tenant_id",
                "ORDER BY lt.sales_delivery_detail_id, lt.lot_seq");
        String delete = normalize(configuration.getMappedStatement("SalesDeliveryDAO.deleteDeliveryLots")
                .getBoundSql(params).getSql());
        assertThat(delete).contains("DELETE FROM tb_sales_delivery_lot_dt", "sales_delivery_id = ?",
                "tenant_id = ?");
        String update = normalize(configuration.getMappedStatement("SalesDeliveryDAO.updateDetailStock")
                .getBoundSql(params).getSql());
        assertThat(update).contains("UPDATE tb_sales_delivery_dt", "warehouse_id = ?",
                "stock_status = ?", "stock_processed_at = ?", "stock_processed_by = ?",
                "sales_delivery_detail_id = ?", "sales_delivery_id = ?", "tenant_id = ?");
    }

    @Test
    void inPlaceUpdateStatementsScopeToTenantAndDeliveryAndBindIdLists() throws Exception {
        Configuration configuration = parse();
        for (String id : Arrays.asList("updateDeliveryDetail", "deleteDeliveryLotsByDetailIds",
                "deleteDeliveryDetailsByIds", "shiftDetailLineNos")) {
            assertThat(configuration.hasStatement("SalesDeliveryDAO." + id)).as(id).isTrue();
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 71L);
        params.put("salesDeliveryId", 500L);
        params.put("salesDeliveryDetailId", 9L);
        params.put("detailIds", Arrays.asList(9L, 10L, 11L));

        BoundSql update = configuration.getMappedStatement("SalesDeliveryDAO.updateDeliveryDetail")
                .getBoundSql(params);
        String updateSql = normalize(update.getSql());
        assertThat(updateSql).contains("UPDATE tb_sales_delivery_dt", "line_no = ?", "material_id = ?",
                "delivery_qty = ?", "unit_price = ?", "supply_amt = ?", "vat_amt = ?", "total_amt = ?",
                "sales_delivery_detail_id = ?", "sales_delivery_id = ?", "tenant_id = ?")
                .doesNotContain("warehouse_id", "stock_status", "stock_processed_at", "stock_processed_by",
                        "sales_order_id", "sales_delivery_plan_detail_id");
        assertJdbcType(update, "deliveryQty", JdbcType.NUMERIC);
        assertJdbcType(update, "totalAmt", JdbcType.NUMERIC);
        assertJdbcType(update, "salesDeliveryDetailId", JdbcType.BIGINT);

        for (String[] pair : new String[][] {
                {"deleteDeliveryLotsByDetailIds", "DELETE FROM tb_sales_delivery_lot_dt"},
                {"deleteDeliveryDetailsByIds", "DELETE FROM tb_sales_delivery_dt"}}) {
            BoundSql delete = configuration.getMappedStatement("SalesDeliveryDAO." + pair[0]).getBoundSql(params);
            assertThat(normalize(delete.getSql())).as(pair[0]).contains(pair[1], "sales_delivery_id = ?",
                    "tenant_id = ?", "sales_delivery_detail_id IN ( ? , ? , ? )");
            assertThat(delete.getParameterMappings()).as(pair[0]).hasSize(5);
        }

        BoundSql shift = configuration.getMappedStatement("SalesDeliveryDAO.shiftDetailLineNos")
                .getBoundSql(params);
        assertThat(normalize(shift.getSql())).contains("UPDATE tb_sales_delivery_dt",
                "line_no = line_no + 100000", "sales_delivery_id = ?", "tenant_id = ?");
        assertThat(shift.getParameterMappings()).extracting(ParameterMapping::getProperty)
                .containsExactly("salesDeliveryId", "tenantId");
    }

    @Test
    void detailRequestCarriesOptionalSavedDetailId() {
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailRequestVO request =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailRequestVO();
        assertThat(request.getSalesDeliveryDetailId()).isNull();
        request.setSalesDeliveryDetailId(9L);
        assertThat(request.getSalesDeliveryDetailId()).isEqualTo(9L);
    }

    @Test
    void detailInsertAcceptsWarehouseAndDefaultsStockStatusToNa() throws Exception {
        Configuration configuration = parse();
        BoundSql bound = sql(configuration, "insertDeliveryDetail");
        String query = normalize(bound.getSql());
        assertThat(query).contains("warehouse_id", "stock_status", "COALESCE(?, 'NA')");
        assertJdbcType(bound, "warehouseId", JdbcType.BIGINT);
        assertJdbcType(bound, "stockStatus", JdbcType.VARCHAR);
    }

    @Test
    void detailAndStatusQueriesExposeStockColumnsAndWarehouseName() throws Exception {
        Configuration configuration = parse();
        for (String id : Arrays.asList("selectDeliveryDetails", "selectDeliveryStatus")) {
            String query = normalize(sql(configuration, id).getSql());
            assertThat(query).as(id).contains("d.stock_status AS stockStatus",
                    "d.warehouse_id AS warehouseId", "w.warehouse_name AS warehouseName",
                    "d.stock_processed_at AS stockProcessedAt",
                    "d.stock_processed_by AS stockProcessedBy",
                    "pu.user_nm AS stockProcessedByName",
                    "LEFT JOIN tb_login_account pla", "pla.login_code = d.stock_processed_by",
                    "LEFT JOIN tb_user pu",
                    "LEFT JOIN tb_warehouse w");
        }
    }

    @Test
    void statusSearchFiltersStockStatusOnlyForPendingOrApplied() throws Exception {
        Configuration configuration = parse();
        for (String value : Arrays.asList(null, "", "ALL")) {
            assertThat(statusQuery(configuration, value)).as(String.valueOf(value))
                    .doesNotContain("d.stock_status = ?");
        }
        for (String value : Arrays.asList("PENDING", "APPLIED")) {
            assertThat(statusQuery(configuration, value)).as(value).contains("d.stock_status = ?")
                    .contains("h.tenant_id = ?");
            assertThat(statusBinding(configuration, value)).as(value).contains("stockStatus");
        }
    }

    @Test
    void lotAndStockVosCarryContractFields() throws Exception {
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO lotReq =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO();
        lotReq.setLocationCode("A-01");
        lotReq.setLotId(5L);
        lotReq.setQty(java.math.BigDecimal.ONE);
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailRequestVO detailReq =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailRequestVO();
        detailReq.setWarehouseId(3L);
        detailReq.setLots(Arrays.asList(lotReq));
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryRequestVO req =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryRequestVO();
        req.setAllowStockPending(Boolean.TRUE);
        assertThat(req.getAllowStockPending()).isTrue();
        assertThat(detailReq.getLots().get(0).getLotId()).isEqualTo(5L);

        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotVO lot =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotVO();
        lot.setSalesDeliveryLotId(1L);
        lot.setLotSeq(1);
        lot.setLocationCode("A-01");
        lot.setLotId(5L);
        lot.setLotNo("L1");
        lot.setExpireDt(java.time.LocalDate.of(2027, 1, 1));
        lot.setDeliveryQty(java.math.BigDecimal.ONE);
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailVO detail =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailVO();
        detail.setWarehouseId(3L);
        detail.setWarehouseName("W");
        detail.setStockStatus("PENDING");
        detail.setStockProcessedAt(java.time.LocalDateTime.now());
        detail.setStockProcessedBy("u");
        detail.setLots(Arrays.asList(lot));
        assertThat(detail.getLots()).hasSize(1);

        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStatusVO status =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStatusVO();
        status.setStockStatus("APPLIED");
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStockProcessRequestVO proc =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStockProcessRequestVO();
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStockProcessRequestVO.Detail pd =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStockProcessRequestVO.Detail();
        pd.setSalesDeliveryDetailId(9L);
        pd.setWarehouseId(3L);
        pd.setLots(Arrays.asList(lotReq));
        proc.setDetails(Arrays.asList(pd));
        assertThat(proc.getDetails().get(0).getSalesDeliveryDetailId()).isEqualTo(9L);
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStatusSearchVO search =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStatusSearchVO();
        search.setStockStatus("PENDING");
        assertThat(search.getStockStatus()).isEqualTo("PENDING");
    }

    private java.util.List<String> statusBinding(Configuration configuration, String stockStatus) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 71L);
        params.put("userId", "u");
        params.put("deliveryDtFrom", "2026-11-01");
        params.put("deliveryDtTo", "2026-11-30");
        params.put("stockStatus", stockStatus);
        java.util.List<String> names = new java.util.ArrayList<String>();
        for (org.apache.ibatis.mapping.ParameterMapping mapping : configuration
                .getMappedStatement("SalesDeliveryDAO.selectDeliveryStatus").getBoundSql(params)
                .getParameterMappings()) {
            names.add(mapping.getProperty());
        }
        return names;
    }

    private String statusQuery(Configuration configuration, String stockStatus) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 71L);
        params.put("userId", "u");
        params.put("deliveryDtFrom", "2026-11-01");
        params.put("deliveryDtTo", "2026-11-30");
        params.put("stockStatus", stockStatus);
        return normalize(configuration.getMappedStatement("SalesDeliveryDAO.selectDeliveryStatus")
                .getBoundSql(params).getSql());
    }

    private String normalize(String sql) {
        return sql.replaceAll("\\s+", " ");
    }
}
