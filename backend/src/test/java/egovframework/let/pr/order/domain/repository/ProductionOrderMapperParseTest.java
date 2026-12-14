package egovframework.let.pr.order.domain.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLConfigBuilder;
import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.mapping.MappedStatement;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * 생산지시 포장계획/배치 MyBatis 매퍼 XML이 올바르게 파싱되고, 대표 파라미터로 BoundSql을 만들 수 있는지 확인한다.
 * (실제 DB 연결 없이 XML/OGNL 오류만 잡아내는 가벼운 스모크 테스트)
 */
class ProductionOrderMapperParseTest {
    private static final String PACKAGE_RESOURCE =
            "egovframework/mapper/let/pr/order/create/ProductionPackage_SQL_postgresql.xml";
    private static final String BATCH_RESOURCE =
            "egovframework/mapper/let/pr/order/batch/ProductionBatch_SQL_postgresql.xml";
    private static final String CONFIG_RESOURCE = "egovframework/mapper/config/mapper-config.xml";
    private Configuration configuration;

    @BeforeEach
    void parseMappers() throws Exception {
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(CONFIG_RESOURCE)) {
            assertThat(stream).as("MyBatis configuration resource").isNotNull();
            configuration = new XMLConfigBuilder(stream).parse();
        }
        for (String resource : new String[] {PACKAGE_RESOURCE, BATCH_RESOURCE}) {
            try (InputStream stream = getClass().getClassLoader().getResourceAsStream(resource)) {
                assertThat(stream).as(resource).isNotNull();
                new XMLMapperBuilder(stream, configuration, resource, configuration.getSqlFragments()).parse();
            }
        }
    }

    private BoundSql bound(String id, Map<String, Object> params) {
        MappedStatement statement = configuration.getMappedStatement(id);
        return statement.getBoundSql(params);
    }

    @Test
    void packageMapperStatementsRenderWithRepresentativeParams() {
        Map<String, Object> candidateParams = new HashMap<String, Object>();
        candidateParams.put("tenantId", 7L);
        candidateParams.put("orderDtFrom", LocalDate.of(2026, 12, 1));
        candidateParams.put("orderDtTo", LocalDate.of(2026, 12, 10));
        candidateParams.put("keyword", "다크");
        assertThat(sql(bound("ProductionPackageDAO.selectSalesOrderCandidates", candidateParams)))
                .contains("tb_sales_order_dt", "tb_production_package_dt", "remain_qty");

        Map<String, Object> byDetailParams = new HashMap<String, Object>();
        byDetailParams.put("tenantId", 7L);
        byDetailParams.put("salesOrderDetailId", 10L);
        assertThat(sql(bound("ProductionPackageDAO.selectSalesOrderCandidateByDetailId", byDetailParams)))
                .contains("d.sales_order_detail_id = ?");

        Map<String, Object> materialRefParams = new HashMap<String, Object>();
        materialRefParams.put("tenantId", 7L);
        materialRefParams.put("materialId", 135L);
        assertThat(sql(bound("ProductionPackageDAO.selectMaterialRef", materialRefParams)))
                .contains("tb_material_info");

        Map<String, Object> insertParams = new HashMap<String, Object>();
        insertParams.put("tenantId", 7L);
        insertParams.put("packageNo", "PP-20261211-0001");
        insertParams.put("productionDt", LocalDate.of(2026, 12, 11));
        insertParams.put("materialId", 135L);
        insertParams.put("groupMaterialId", 131L);
        insertParams.put("sourceType", "DIRECT");
        insertParams.put("salesOrderId", null);
        insertParams.put("salesOrderDetailId", null);
        insertParams.put("customerId", null);
        insertParams.put("qtyEa", new BigDecimal("4000"));
        insertParams.put("deliveryDt", null);
        insertParams.put("remark", "");
        insertParams.put("createdBy", "jkpark");
        assertThat(sql(bound("ProductionPackageDAO.insertPackage", insertParams)))
                .contains("INSERT INTO tb_production_package_dt");

        Map<String, Object> listParams = new HashMap<String, Object>();
        listParams.put("tenantId", 7L);
        listParams.put("productionDt", LocalDate.of(2026, 12, 11));
        listParams.put("keyword", null);
        assertThat(sql(bound("ProductionPackageDAO.selectPackages", listParams)))
                .contains("batch_count");

        Map<String, Object> rangeListParams = new HashMap<String, Object>();
        rangeListParams.put("tenantId", 7L);
        rangeListParams.put("productionDt", null);
        rangeListParams.put("productionDtFrom", LocalDate.of(2026, 12, 1));
        rangeListParams.put("productionDtTo", LocalDate.of(2026, 12, 10));
        rangeListParams.put("keyword", null);
        assertThat(sql(bound("ProductionPackageDAO.selectPackages", rangeListParams)))
                .contains("pkg.production_dt >= ?", "pkg.production_dt <= ?");

        Map<String, Object> byIdsParams = new HashMap<String, Object>();
        byIdsParams.put("tenantId", 7L);
        byIdsParams.put("packageIds", Arrays.asList(1L, 2L));
        assertThat(sql(bound("ProductionPackageDAO.selectPackagesByIds", byIdsParams)))
                .contains("pkg.production_package_id IN");

        Map<String, Object> existsParams = new HashMap<String, Object>();
        existsParams.put("tenantId", 7L);
        existsParams.put("productionPackageId", 1L);
        assertThat(sql(bound("ProductionPackageDAO.existsPackageMaterials", existsParams)))
                .contains("tb_production_package_material_dt");

        Map<String, Object> insertPkgMaterialParams = new HashMap<String, Object>();
        insertPkgMaterialParams.put("tenantId", 7L);
        insertPkgMaterialParams.put("createdBy", "jkpark");
        insertPkgMaterialParams.put("rows", Collections.singletonList(packageMaterialRow()));
        assertThat(sql(bound("ProductionPackageDAO.insertPackageMaterials", insertPkgMaterialParams)))
                .contains("INSERT INTO tb_production_package_material_dt");

        Map<String, Object> summaryParams = new HashMap<String, Object>();
        summaryParams.put("tenantId", 7L);
        summaryParams.put("productionDt", LocalDate.of(2026, 12, 11));
        assertThat(sql(bound("ProductionPackageDAO.selectPackageMaterialsByProductionDt", summaryParams)))
                .contains("tb_production_package_material_dt");
    }

    @Test
    void batchMapperStatementsRenderWithRepresentativeParams() {
        Map<String, Object> insertBatchParams = new HashMap<String, Object>();
        insertBatchParams.put("tenantId", 7L);
        insertBatchParams.put("batchNo", "PB-20261211-0001");
        insertBatchParams.put("productionDt", LocalDate.of(2026, 12, 11));
        insertBatchParams.put("groupMaterialId", 131L);
        insertBatchParams.put("batchSeq", 1);
        insertBatchParams.put("batchQty", new BigDecimal("10"));
        insertBatchParams.put("remark", null);
        insertBatchParams.put("createdBy", "jkpark");
        assertThat(sql(bound("ProductionBatchDAO.insertBatch", insertBatchParams)))
                .contains("INSERT INTO tb_production_batch_dt");

        Map<String, Object> linkRow = new HashMap<String, Object>();
        linkRow.put("productionPackageId", 1L);
        linkRow.put("productionBatchId", 2L);
        Map<String, Object> insertLinksParams = new HashMap<String, Object>();
        insertLinksParams.put("tenantId", 7L);
        insertLinksParams.put("createdBy", "jkpark");
        insertLinksParams.put("rows", Collections.singletonList(linkRow));
        assertThat(sql(bound("ProductionBatchDAO.insertLinks", insertLinksParams)))
                .contains("tb_production_package_batch_link_dt");

        Map<String, Object> idsParams = new HashMap<String, Object>();
        idsParams.put("tenantId", 7L);
        idsParams.put("packageIds", Arrays.asList(1L, 2L));
        assertThat(sql(bound("ProductionBatchDAO.selectBatchIdsLinkedToPackages", idsParams)))
                .contains("production_package_id IN");
        assertThat(sql(bound("ProductionBatchDAO.deleteLinksByPackageIds", idsParams)))
                .contains("DELETE FROM tb_production_package_batch_link_dt");

        Map<String, Object> batchIdsParams = new HashMap<String, Object>();
        batchIdsParams.put("tenantId", 7L);
        batchIdsParams.put("batchIds", Arrays.asList(5L, 6L));
        assertThat(sql(bound("ProductionBatchDAO.selectOrphanBatchIds", batchIdsParams)))
                .contains("NOT EXISTS");
        assertThat(sql(bound("ProductionBatchDAO.deleteBatchMaterialsByBatchIds", batchIdsParams)))
                .contains("tb_production_batch_material_dt");

        Map<String, Object> cancelManyParams = new HashMap<String, Object>();
        cancelManyParams.put("tenantId", 7L);
        cancelManyParams.put("batchIds", Arrays.asList(5L, 6L));
        cancelManyParams.put("updatedBy", "jkpark");
        assertThat(sql(bound("ProductionBatchDAO.cancelBatchesByIds", cancelManyParams)))
                .contains("use_at = 'N'");

        Map<String, Object> insertBatchMaterialParams = new HashMap<String, Object>();
        insertBatchMaterialParams.put("tenantId", 7L);
        insertBatchMaterialParams.put("createdBy", "jkpark");
        insertBatchMaterialParams.put("rows", Collections.singletonList(batchMaterialRow()));
        assertThat(sql(bound("ProductionBatchDAO.insertBatchMaterials", insertBatchMaterialParams)))
                .contains("INSERT INTO tb_production_batch_material_dt");

        Map<String, Object> listParams = new HashMap<String, Object>();
        listParams.put("tenantId", 7L);
        listParams.put("productionDt", LocalDate.of(2026, 12, 11));
        listParams.put("keyword", null);
        assertThat(sql(bound("ProductionBatchDAO.selectBatches", listParams)))
                .contains("package_count");

        Map<String, Object> rangeListParams = new HashMap<String, Object>();
        rangeListParams.put("tenantId", 7L);
        rangeListParams.put("productionDt", null);
        rangeListParams.put("productionDtFrom", LocalDate.of(2026, 12, 1));
        rangeListParams.put("productionDtTo", LocalDate.of(2026, 12, 10));
        rangeListParams.put("keyword", null);
        assertThat(sql(bound("ProductionBatchDAO.selectBatches", rangeListParams)))
                .contains("b.production_dt >= ?", "b.production_dt <= ?");

        Map<String, Object> byIdParams = new HashMap<String, Object>();
        byIdParams.put("tenantId", 7L);
        byIdParams.put("productionBatchId", 1L);
        assertThat(sql(bound("ProductionBatchDAO.selectBatchById", byIdParams))).contains("tb_production_batch_dt");

        Map<String, Object> batchQtyParams = new HashMap<String, Object>();
        batchQtyParams.put("tenantId", 7L);
        batchQtyParams.put("productionBatchId", 1L);
        batchQtyParams.put("batchQty", new BigDecimal("12"));
        batchQtyParams.put("updatedBy", "jkpark");
        assertThat(sql(bound("ProductionBatchDAO.updateBatchQty", batchQtyParams))).contains("batch_qty = ?");

        Map<String, Object> cancelOneParams = new HashMap<String, Object>();
        cancelOneParams.put("tenantId", 7L);
        cancelOneParams.put("productionBatchId", 1L);
        cancelOneParams.put("updatedBy", "jkpark");
        assertThat(sql(bound("ProductionBatchDAO.cancelBatch", cancelOneParams))).contains("use_at = 'N'");
        assertThat(sql(bound("ProductionBatchDAO.deleteLinksByBatchId", cancelOneParams)))
                .contains("tb_production_package_batch_link_dt");

        Map<String, Object> materialsParams = new HashMap<String, Object>();
        materialsParams.put("tenantId", 7L);
        materialsParams.put("productionBatchId", 1L);
        assertThat(sql(bound("ProductionBatchDAO.selectBatchMaterials", materialsParams)))
                .contains("tb_production_batch_material_dt");

        Map<String, Object> summaryParams = new HashMap<String, Object>();
        summaryParams.put("tenantId", 7L);
        summaryParams.put("productionDt", LocalDate.of(2026, 12, 11));
        assertThat(sql(bound("ProductionBatchDAO.selectBatchMaterialsByProductionDt", summaryParams)))
                .contains("tb_production_batch_material_dt");
    }

    private Map<String, Object> packageMaterialRow() {
        Map<String, Object> row = new HashMap<String, Object>();
        row.put("productionPackageId", 1L);
        row.put("materialId", 123L);
        row.put("bomType", "SUB");
        row.put("requiredQty", new BigDecimal("1"));
        row.put("plannedQty", new BigDecimal("4000"));
        row.put("unit", "EA");
        row.put("remark", "");
        return row;
    }

    private Map<String, Object> batchMaterialRow() {
        Map<String, Object> row = new HashMap<String, Object>();
        row.put("productionBatchId", 1L);
        row.put("materialId", 111L);
        row.put("bomType", "PURCHASE");
        row.put("contentPercent", new BigDecimal("55"));
        row.put("contentWeight", new BigDecimal("11"));
        row.put("plannedQty", new BigDecimal("165"));
        row.put("unit", "KG");
        row.put("inputOrder", "가");
        row.put("remark", "");
        return row;
    }

    private String sql(BoundSql bound) {
        return bound.getSql().replaceAll("\\s+", " ");
    }
}
