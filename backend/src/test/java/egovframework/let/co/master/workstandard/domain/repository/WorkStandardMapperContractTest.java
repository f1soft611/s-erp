package egovframework.let.co.master.workstandard.domain.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import egovframework.let.co.master.workstandard.domain.model.WorkStandardDetailBatchVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardDetailVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardFormulaVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSetProductVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSubMaterialVO;
import org.apache.ibatis.builder.xml.XMLConfigBuilder;
import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.mapping.MappedStatement;
import org.apache.ibatis.mapping.SqlCommandType;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class WorkStandardMapperContractTest {
    private static final String RESOURCE =
            "egovframework/mapper/let/co/master/workstandard/WorkStandard_SQL_postgresql.xml";
    private static final String CONFIG_RESOURCE = "egovframework/mapper/config/mapper-config.xml";
    private Configuration configuration;

    @BeforeEach
    void parseMapper() throws Exception {
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(CONFIG_RESOURCE)) {
            assertThat(stream).as("MyBatis configuration resource").isNotNull();
            configuration = new XMLConfigBuilder(stream).parse();
        }
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(RESOURCE)) {
            assertThat(stream).as("work-standard MyBatis mapper resource").isNotNull();
            new XMLMapperBuilder(stream, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
    }

    @Test
    void readsAndReferencesAreTenantScoped() {
        Map<String, Object> parameters = new HashMap<String, Object>();
        parameters.put("tenantId", 17L);
        parameters.put("workStandardId", 31L);
        parameters.put("materialId", 41L);
        parameters.put("referenceId", 41L);
        parameters.put("userId", 51L);
        parameters.put("processMapId", 61L);
        parameters.put("keyword", "mix");
        parameters.put("changeType", "NEW");
        parameters.put("itemKind", "single");
        parameters.put("periodFrom", null);
        parameters.put("periodTo", null);
        parameters.put("latestOnly", false);

        for (String id : new String[] {"selectWorkStandardList", "selectWorkStandardHeaderById",
                "selectWorkStandardHeaderByMaterialId", "selectWorkStandardHeaderForUpdate",
                "selectActiveMaterial", "selectActiveUser",
                "selectActiveProcessMap", "selectActiveCommonCode"}) {
            BoundSql bound = statement(id).getBoundSql(parameters);
            assertThat(sql(bound)).contains("tenant_id = ?");
            assertThat(bound.getParameterMappings()).anyMatch(mapping -> "tenantId".equals(mapping.getProperty()));
        }
        assertThat(sql(statement("selectWorkStandardHeaderForUpdate").getBoundSql(parameters))).endsWith("FOR UPDATE OF h");
        assertThat(sql(statement("selectActiveCommonCode").getBoundSql(parameters)))
                .contains("tb_common_code_group", "tb_common_code_item",
                        "i.group_id = g.common_code_group_id");
        assertThat(sql(statement("selectWorkStandardHeaderById").getBoundSql(parameters)))
                .contains("ctg.common_code_group_id")
                .doesNotContain("mtg.common_code_group_id", "material_type_code", "material_type_name");
        assertThat(sql(statement("selectWorkStandardHeaderByMaterialId").getBoundSql(parameters)))
                .contains("material_id = ?", "tenant_id = ?");
        assertThat(sql(statement("selectActiveMaterial").getBoundSql(parameters)))
                .contains("delete_status = 'N'", "deleted_at IS NULL", "use_at = 'Y'");
        assertThat(sql(statement("selectActiveUser").getBoundSql(parameters))).contains("use_at = 'Y'");
        assertThat(sql(statement("selectActiveProcessMap").getBoundSql(parameters)))
                .contains("pm.tenant_id = ?", "pg.tenant_id = pm.tenant_id", "pr.tenant_id = pm.tenant_id",
                        "pg.inactive = FALSE", "pr.inactive = FALSE");
        assertThat(sql(statement("selectWorkStandardList").getBoundSql(parameters)))
                .contains("m.tenant_id = h.tenant_id", "gm.tenant_id = h.tenant_id",
                        "production.tenant_id = h.tenant_id", "researcher.tenant_id = h.tenant_id",
                        "sales.tenant_id = h.tenant_id");
        MappedStatement lock = statement("selectWorkStandardHeaderForUpdate");
        assertThat(lock.isUseCache()).isFalse();
        assertThat(lock.isFlushCacheRequired()).isTrue();
    }

    @Test
    void processOptionsUseActiveTenantMappingIdentityAndActiveMasters() {
        Map<String, Object> parameters = Collections.<String, Object>singletonMap("tenantId", 17L);
        String sql = sql(statement("selectProcessOptions").getBoundSql(parameters));
        assertThat(sql).contains("FROM tb_process_group_process", "JOIN tb_process_group",
                "JOIN tb_process", "map_id", "pm.tenant_id = ?", "pg.tenant_id = pm.tenant_id",
                "pr.tenant_id = pm.tenant_id", "pg.inactive = FALSE", "pr.inactive = FALSE",
                "pr.description AS process_description",
                "pr.production_outsource", "pr.purchase_outsource", "pr.inspection",
                "pr.packing", "pr.stock_management", "pr.previous_stock_out",
                "pr.final_process", "pr.planned_equipment", "pr.actual_equipment_required",
                "pr.inactive")
                .contains("pm.tenant_id = ?")
                .doesNotContain("DISTINCT");
    }

    @Test
    void detailReadsAndAllFourBatchInsertDeleteStatementsKeepOrderedTenantOwnership() {
        Map<String, Object> parameters = new HashMap<String, Object>();
        parameters.put("tenantId", 17L);
        parameters.put("workStandardId", 31L);
        for (String id : new String[] {"selectProcessRows", "selectFormulaRows", "selectSubMaterialRows",
                "selectSetProductRows"}) {
            String sql = sql(statement(id).getBoundSql(parameters));
            assertThat(sql).contains("tenant_id = ?", "work_standard_id = ?")
                    .endsWith("ORDER BY d.sort_seq ASC");
        }
        String formulaSql = sql(statement("selectFormulaRows").getBoundSql(parameters));
        assertThat(formulaSql).contains("m.unit AS material_unit", "m.tenant_id = d.tenant_id");
        assertThat(sql(statement("selectProcessRows").getBoundSql(parameters)))
                .contains("pm.tenant_id = d.tenant_id");
        assertThat(sql(statement("selectSubMaterialRows").getBoundSql(parameters)))
                .contains("m.tenant_id = d.tenant_id");
        assertThat(sql(statement("selectSetProductRows").getBoundSql(parameters)))
                .contains("m.tenant_id = d.tenant_id");
        assertThat(configuration.getResultMap("WorkStandardDAO.workStandardFormulaMap").getResultMappings())
                .anySatisfy(mapping -> {
                    assertThat(mapping.getProperty()).isEqualTo("unit");
                    assertThat(mapping.getColumn()).isEqualTo("material_unit");
                });

        Map<String, Object> batch = batchParameters();
        for (String[] detail : new String[][] {
                {"insertProcessRows", "deleteProcessRows", "tb_co_work_standard_process_dt", "process_detail_id",
                        "process_map_id", "description", "temp_from", "filter_value"},
                {"insertFormulaRows", "deleteFormulaRows", "tb_co_work_standard_formula_dt", "formula_detail_id",
                        "input_order", "material_id", "unit", "content_percent", "bom_type",
                        "material_dissolving"},
                {"insertSubMaterialRows", "deleteSubMaterialRows", "tb_co_work_standard_sub_material_dt",
                        "sub_material_detail_id", "material_id", "required_qty", "consume_process", "bom_type"},
                {"insertSetProductRows", "deleteSetProductRows", "tb_co_work_standard_set_product_dt",
                        "set_product_detail_id", "material_id", "qty", "consume_process", "bom_type", "remark"}}) {
            String insertSql = sql(statement(detail[0]).getBoundSql(batch));
            assertThat(insertSql).contains("INSERT INTO " + detail[2], "tenant_id", "work_standard_id",
                    "sort_seq", "created_by", "updated_by", "CURRENT_TIMESTAMP")
                    .containsPattern("\\)\\s*,\\s*\\(");
            for (int i = 4; i < detail.length; i++) {
                assertThat(insertSql).contains(detail[i]);
            }
            if ("insertSubMaterialRows".equals(detail[0])) {
                assertThat(insertSql).doesNotContain("valid_from", "valid_to");
            }
            if ("insertProcessRows".equals(detail[0])) {
                assertThat(insertSql).contains("COALESCE(?, 0)", "COALESCE(?, '')", "COALESCE(?, FALSE)");
            } else if ("insertFormulaRows".equals(detail[0])) {
                assertThat(insertSql).contains("COALESCE(?, FALSE)", "COALESCE(?, '')");
            } else {
                assertThat(insertSql).contains("COALESCE(?, '')");
            }
            assertThat(statement(detail[0]).getBoundSql(batch).getParameterMappings())
                    .filteredOn(mapping -> "tenantId".equals(mapping.getProperty())).hasSize(2);
            String deleteSql = sql(statement(detail[1]).getBoundSql(batch));
            assertThat(deleteSql).contains("DELETE FROM " + detail[2], "tenant_id = ?", "work_standard_id = ?");
            assertThat(deleteSql).doesNotContain(detail[3]);
        }
    }

    @Test
    void detailUpsertsOnlyUpdateWhenStoredBusinessValuesDiffer() {
        Map<String, Object> batch = batchParameters();
        for (String id : new String[] {"insertProcessRows", "insertFormulaRows",
                "insertSubMaterialRows", "insertSetProductRows"}) {
            String insertSql = sql(statement(id).getBoundSql(batch));
            assertThat(insertSql).as(id).contains("IS DISTINCT FROM");
        }
    }

    @Test
    void detailUpdatesRetainIdentityAuditAndDeleteOnlyOmittedIds() {
        for (String[] detail : new String[][] {
                {"shiftProcessSortSequences", "deleteProcessRowsExceptIds", "insertProcessRows",
                        "tb_co_work_standard_process_dt", "process_detail_id", "processDetailId"},
                {"shiftFormulaSortSequences", "deleteFormulaRowsExceptIds", "insertFormulaRows",
                        "tb_co_work_standard_formula_dt", "formula_detail_id", "formulaDetailId"},
                {"shiftSubMaterialSortSequences", "deleteSubMaterialRowsExceptIds", "insertSubMaterialRows",
                        "tb_co_work_standard_sub_material_dt", "sub_material_detail_id", "subMaterialDetailId"},
                {"shiftSetProductSortSequences", "deleteSetProductRowsExceptIds", "insertSetProductRows",
                        "tb_co_work_standard_set_product_dt", "set_product_detail_id", "setProductDetailId"}}) {
            Map<String, Object> batch = batchParameters();
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> rows = (List<Map<String, Object>>) batch.get("rows");
            rows.get(0).put(detail[5], 101L);
            rows.get(1).put(detail[5], 102L);
            String shiftSql = sql(statement(detail[0]).getBoundSql(batch));
            assertThat(shiftSql).contains("UPDATE " + detail[3], "SET sort_seq = -sort_seq",
                    "tenant_id = ?", "work_standard_id = ?", detail[4] + " = ?", "sort_seq != ?");
            String deleteSql = sql(statement(detail[1]).getBoundSql(batch));
            assertThat(deleteSql).contains("DELETE FROM " + detail[3], "tenant_id = ?",
                    "work_standard_id = ?", detail[4] + " NOT IN ( ? , ? )");

            String insertSql = sql(statement(detail[2]).getBoundSql(batch));
            assertThat(insertSql).contains("COALESCE(?, nextval(pg_get_serial_sequence",
                    "ON CONFLICT (" + detail[4] + ") DO UPDATE SET",
                    "updated_by = EXCLUDED.updated_by", "updated_at = EXCLUDED.updated_at")
                    .doesNotContain("created_by = EXCLUDED", "created_at = EXCLUDED");
            assertThat(statement(detail[2]).getBoundSql(batch).getParameterMappings())
                    .anySatisfy(mapping -> {
                        assertThat(mapping.getProperty()).contains(detail[5]);
                        assertThat(mapping.getJdbcType()).isNotNull().hasToString("BIGINT");
                    });

            batch.put("rows", Collections.emptyList());
            assertThat(sql(statement(detail[1]).getBoundSql(batch)))
                    .doesNotContain("NOT IN")
                    .contains("tenant_id = ?", "work_standard_id = ?");
        }
    }

    @Test
    void processWritesOmitRemovedColumnsAndStoredInputMaterialsFromInsertAndUpsert() {
        String insertSql = sql(statement("insertProcessRows").getBoundSql(batchParameters()));
        int conflict = insertSql.indexOf("ON CONFLICT");
        assertThat(conflict).isPositive();
        for (String removed : new String[] {"item_name", "box", "qty", "area", "work_minutes", "method", "place",
                "equipment", "container", "input_materials"}) {
            // 컬럼 목록(INSERT)과 DO UPDATE SET 목록 모두에서 빠져 있어야 기본값/기존 값이 유지된다.
            assertThat(insertSql).as(removed).doesNotContainPattern("\\b" + removed + "\\b");
        }
        assertThat(insertSql.substring(conflict)).contains("description = EXCLUDED.description",
                "remark = EXCLUDED.remark", "filter_unit = EXCLUDED.filter_unit");
    }

    @Test
    void processInputStatementsAreTenantScopedAndOrdered() {
        Map<String, Object> key = new HashMap<String, Object>();
        key.put("tenantId", 17L);
        key.put("workStandardId", 31L);
        String selectSql = sql(statement("selectProcessInputs").getBoundSql(key));
        assertThat(selectSql).contains("FROM tb_co_work_standard_process_input_dt", "tenant_id = ?",
                "work_standard_id = ?").endsWith("ORDER BY d.process_detail_id ASC, d.sort_seq ASC");
        String deleteSql = sql(statement("deleteProcessInputs").getBoundSql(key));
        assertThat(deleteSql).contains("DELETE FROM tb_co_work_standard_process_input_dt", "tenant_id = ?",
                "work_standard_id = ?");

        Map<String, Object> link1 = new HashMap<String, Object>();
        link1.put("processDetailId", 501L);
        link1.put("formulaDetailId", 601L);
        link1.put("sortSeq", 1);
        Map<String, Object> link2 = new HashMap<String, Object>(link1);
        link2.put("formulaDetailId", 602L);
        link2.put("sortSeq", 2);
        Map<String, Object> batch = new HashMap<String, Object>();
        batch.put("tenantId", 17L);
        batch.put("workStandardId", 31L);
        batch.put("actorId", 7L);
        batch.put("rows", Arrays.asList(link1, link2));
        BoundSql insert = statement("insertProcessInputs").getBoundSql(batch);
        assertThat(sql(insert)).contains("INSERT INTO tb_co_work_standard_process_input_dt", "tenant_id",
                "work_standard_id", "process_detail_id", "formula_detail_id", "sort_seq", "created_by",
                "updated_by").containsPattern("\\)\\s*,\\s*\\(");
        assertThat(insert.getParameterMappings()).filteredOn(mapping -> "tenantId".equals(mapping.getProperty()))
                .hasSize(2);
    }

    @Test
    void processResultMapNoLongerMapsRemovedColumnsOrStoredInputMaterials() {
        List<String> properties = configuration.getResultMap("WorkStandardDAO.workStandardProcessMap")
                .getResultMappings().stream().map(mapping -> mapping.getProperty())
                .collect(java.util.stream.Collectors.toList());
        assertThat(properties).doesNotContain("inputMaterials", "itemName", "box", "qty", "area", "workMinutes",
                "method", "place", "equipment", "container");
        assertThat(properties).contains("description", "important", "remark");
    }

    @Test
    void formulaMapperUsesLegacyInputOrderAndContentFields() {
        List<String> properties = configuration.getResultMap("WorkStandardDAO.workStandardFormulaMap")
                .getResultMappings().stream()
                .map(mapping -> mapping.getProperty())
                .collect(java.util.stream.Collectors.toList());
        assertThat(properties).contains("inputOrder", "contentPercent", "bomType", "materialDissolving");
        assertThat(properties).doesNotContain("consumeProcess", "validFrom", "validTo");

        String insertSql = sql(statement("insertFormulaRows").getBoundSql(batchParameters()));
        assertThat(insertSql).contains("input_order", "content_percent", "bom_type", "material_dissolving")
                .doesNotContain("process_name", "input_qty", "ratio", "lot_input", "substitute");
    }

    @Test
    void formulaWritesOmitRemovedColumnsFromInsertAndUpsert() {
        String insertSql = sql(statement("insertFormulaRows").getBoundSql(batchParameters()));
        assertThat(insertSql).contains("ON CONFLICT");
        for (String removed : new String[] {"consume_process", "valid_from", "valid_to"}) {
            // 컬럼 목록·DO UPDATE SET·IS DISTINCT FROM 모두에서 빠져야 기본값과 기존 값이 유지된다.
            assertThat(insertSql).as(removed).doesNotContainPattern("\\b" + removed + "\\b");
        }
        assertThat(insertSql.substring(insertSql.indexOf("ON CONFLICT"))).contains(
                "content_percent = EXCLUDED.content_percent", "bom_type = EXCLUDED.bom_type",
                "material_dissolving = EXCLUDED.material_dissolving");
    }

    @Test
    void headerWritesUseDocumentSchemaAndExplicitNullableJdbcTypes() {
        Map<String, Object> header = new HashMap<String, Object>();
        header.put("tenantId", 17L);
        header.put("materialId", 41L);
        header.put("changeTypeCode", "NEW");
        header.put("workStandardNo", "WS-20261204-0001");
        header.put("managementNo", "MGMT-001");
        header.put("changeReason", "");
        header.put("applyStartDt", null);
        header.put("applyEndDt", null);
        header.put("establishedDt", null);
        header.put("revisedDt", null);
        header.put("productionManagerId", null);
        header.put("researcherId", null);
        header.put("salesManagerId", null);
        header.put("actorId", 7L);
        header.put("workStandardId", 31L);
        header.put("expectedUpdatedAt", null);
        BoundSql insert = statement("insertWorkStandardHeader").getBoundSql(header);
        assertThat(statement("insertWorkStandardHeader").getSqlCommandType()).isEqualTo(SqlCommandType.SELECT);
        assertThat(sql(insert)).contains("INSERT INTO tb_co_work_standard_hd", "material_id",
                "change_type_code", "management_no", "apply_start_dt", "created_by", "updated_by",
                "RETURNING work_standard_id");
        assertThat(insert.getParameterMappings()).anySatisfy(mapping -> {
            assertThat(mapping.getProperty()).isEqualTo("productionManagerId");
            assertThat(mapping.getJdbcType()).isNotNull().hasToString("BIGINT");
        });
        header.put("expectedUpdatedAt", LocalDateTime.of(2026, 12, 3, 10, 30));
        BoundSql update = statement("updateWorkStandardHeader").getBoundSql(header);
        assertThat(sql(update)).contains("UPDATE tb_co_work_standard_hd", "tenant_id = ?",
                "updated_at = CURRENT_TIMESTAMP", "AND updated_at = ?");
        assertThat(update.getParameterMappings()).anySatisfy(mapping -> {
            assertThat(mapping.getProperty()).isEqualTo("expectedUpdatedAt");
            assertThat(mapping.getJdbcType()).isNotNull().hasToString("TIMESTAMP");
        });
        assertThat(sql(statement("deleteWorkStandardHeader").getBoundSql(header)))
                .contains("DELETE FROM tb_co_work_standard_hd", "work_standard_id = ?", "tenant_id = ?");
    }

    @Test
    void revisionChangeTypeMapperStatementsUseTenantScopedRelationAndRetainLegacyHeaderCode() {
        assertThat(configuration.hasStatement("WorkStandardDAO.selectActiveChangeTypeCodes"))
                .as("active change-type codes statement").isTrue();
        assertThat(configuration.hasStatement("WorkStandardDAO.selectWorkStandardChangeTypeCodes"))
                .as("revision change-type read statement").isTrue();
        assertThat(configuration.hasStatement("WorkStandardDAO.insertWorkStandardChangeTypeRows"))
                .as("revision change-type insert statement").isTrue();
        assertThat(configuration.hasStatement("WorkStandardDAO.deleteWorkStandardChangeTypeRows"))
                .as("revision change-type delete statement").isTrue();

        Map<String, Object> key = new HashMap<String, Object>();
        key.put("tenantId", 17L);
        key.put("workStandardId", 31L);
        BoundSql activeCodes = statement("selectActiveChangeTypeCodes").getBoundSql(17L);
        assertThat(sql(activeCodes)).contains("g.tenant_id = ?", "WORK_STANDARD_CHANGE_TYPE",
                "i.use_at = 'Y'", "g.use_at = 'Y'", "ORDER BY i.sort_order ASC");
        assertThat(activeCodes.getParameterMappings())
                .anySatisfy(mapping -> assertThat(mapping.getProperty()).isEqualTo("_parameter"));
        assertThat(sql(statement("selectWorkStandardChangeTypeCodes").getBoundSql(key)))
                .contains("tb_co_work_standard_change_type_dt", "tenant_id = ?", "work_standard_id = ?",
                        "WORK_STANDARD_CHANGE_TYPE", "sort_order");
        assertThat(sql(statement("insertWorkStandardChangeTypeRows").getBoundSql(
                categoryBatchParameters())))
                .contains("INSERT INTO tb_co_work_standard_change_type_dt", "tenant_id", "work_standard_id",
                        "change_type_code", "created_by");
        assertThat(sql(statement("deleteWorkStandardChangeTypeRows").getBoundSql(key)))
                .contains("DELETE FROM tb_co_work_standard_change_type_dt", "tenant_id = ?",
                        "work_standard_id = ?");
        assertThat(sql(statement("insertWorkStandardHeader").getBoundSql(
                Collections.<String, Object>singletonMap("changeTypeCode", "PROCESS_CHANGE"))))
                .contains("change_type_code");
        assertThat(statement("insertWorkStandardHeader")
                .getBoundSql(Collections.<String, Object>singletonMap("changeTypeCode", "PROCESS_CHANGE"))
                .getParameterMappings()).anySatisfy(mapping ->
                        assertThat(mapping.getProperty()).isEqualTo("changeTypeCode"));
    }

    private Map<String, Object> categoryBatchParameters() {
        Map<String, Object> row = new HashMap<String, Object>();
        row.put("tenantId", 17L);
        row.put("workStandardId", 31L);
        row.put("changeTypeCode", "PROCESS_CHANGE");
        row.put("actorId", 7L);
        Map<String, Object> batch = new HashMap<String, Object>();
        batch.put("list", Collections.singletonList(row));
        return batch;
    }

    @Test
    void headerContractUsesWorkStandardNoAndChangeReasonWithoutMaterialType() {
        Map<String, Object> header = new HashMap<String, Object>();
        header.put("tenantId", 17L);
        header.put("workStandardId", 31L);
        header.put("keyword", "WS");

        for (String id : new String[] {"selectWorkStandardList", "selectWorkStandardHeaderById",
                "selectWorkStandardHeaderByMaterialId", "selectWorkStandardHeaderForUpdate"}) {
            assertThat(sql(statement(id).getBoundSql(header)))
                    .contains("h.work_standard_no", "h.management_no", "h.change_reason")
                    .doesNotContain("material_type_code", "material_type_name");
        }
        assertThat(sql(statement("selectWorkStandardList").getBoundSql(header)))
                .contains("h.work_standard_no ILIKE");
        assertThat(sql(statement("insertWorkStandardHeader").getBoundSql(header)))
                .contains("work_standard_no", "management_no", "change_reason")
                .doesNotContain("material_type_code");
        String update = sql(statement("updateWorkStandardHeader").getBoundSql(header));
        assertThat(update).contains("management_no = ?").doesNotContain("material_type_code");
        assertThat(update).doesNotContain("work_standard_no");

        List<String> properties = configuration.getResultMap("WorkStandardDAO.workStandardHeaderMap")
                .getResultMappings().stream()
                .map(mapping -> mapping.getProperty())
                .collect(java.util.stream.Collectors.toList());
        assertThat(properties).contains("workStandardNo", "managementNo", "changeReason")
                .doesNotContain("materialTypeCode", "materialTypeName");
    }

    @Test
    void latestOnlyAndMaterialLookupUseLatestRevisionInsteadOfRevisionOne() {
        Map<String, Object> parameters = new HashMap<String, Object>();
        parameters.put("tenantId", 17L);
        parameters.put("referenceId", 41L);
        parameters.put("latestOnly", true);

        String list = sql(statement("selectWorkStandardList").getBoundSql(parameters));
        assertThat(list).doesNotContain("revision = 1")
                .contains("NOT EXISTS", "newer.tenant_id = h.tenant_id", "newer.material_id = h.material_id",
                        "newer.revision > h.revision");
        parameters.put("latestOnly", false);
        assertThat(sql(statement("selectWorkStandardList").getBoundSql(parameters))).doesNotContain("NOT EXISTS");

        assertThat(sql(statement("selectWorkStandardHeaderByMaterialId").getBoundSql(parameters)))
                .contains("h.material_id = ?", "h.tenant_id = ?")
                .endsWith("ORDER BY h.revision DESC LIMIT 1");

        parameters.put("revision", (short) 2);
        BoundSql pinned = statement("selectWorkStandardHeaderByMaterialRevision").getBoundSql(parameters);
        assertThat(sql(pinned)).contains("h.material_id = ?", "h.tenant_id = ?", "h.revision = ?");
        assertThat(pinned.getParameterMappings()).anySatisfy(mapping -> {
            assertThat(mapping.getProperty()).isEqualTo("revision");
            assertThat(mapping.getJdbcType()).isNotNull().hasToString("SMALLINT");
        });
    }

    @Test
    void revisionWritesBindRevisionAndCloseOnlyTheTenantScopedPreviousRow() {
        Map<String, Object> header = new HashMap<String, Object>();
        header.put("tenantId", 17L);
        header.put("workStandardId", 31L);
        header.put("revision", (short) 2);
        header.put("applyEndDt", null);
        header.put("actorId", 7L);

        BoundSql insert = statement("insertWorkStandardHeader").getBoundSql(header);
        assertThat(insert.getParameterMappings()).anySatisfy(mapping -> {
            assertThat(mapping.getProperty()).isEqualTo("revision");
            assertThat(mapping.getJdbcType()).isNotNull().hasToString("SMALLINT");
        });
        assertThat(sql(insert)).doesNotContain("?, 1, ?");

        BoundSql close = statement("updatePreviousRevisionEndDate").getBoundSql(header);
        assertThat(statement("updatePreviousRevisionEndDate").getSqlCommandType()).isEqualTo(SqlCommandType.UPDATE);
        assertThat(sql(close)).contains("UPDATE tb_co_work_standard_hd", "SET apply_end_dt = ?",
                "updated_by = ?", "updated_at = CURRENT_TIMESTAMP",
                "work_standard_id = ?", "tenant_id = ?")
                .doesNotContain("management_no", "change_type_code");
        assertThat(close.getParameterMappings()).anySatisfy(mapping -> {
            assertThat(mapping.getProperty()).isEqualTo("applyEndDt");
            assertThat(mapping.getJdbcType()).isNotNull().hasToString("DATE");
        });
    }

    @Test
    void detailBatchInsertsReturnZeroWithoutCallingMyBatisForNullOrEmptyRows() {
        WorkStandardDAOImpl dao = new WorkStandardDAOImpl();

        assertThat(dao.insertProcessRows(batch(null))).isZero();
        assertThat(dao.insertProcessRows(batch(Collections.<WorkStandardProcessVO>emptyList()))).isZero();
        assertThat(dao.insertFormulaRows(batch(null))).isZero();
        assertThat(dao.insertFormulaRows(batch(Collections.<WorkStandardFormulaVO>emptyList()))).isZero();
        assertThat(dao.insertSubMaterialRows(batch(null))).isZero();
        assertThat(dao.insertSubMaterialRows(batch(Collections.<WorkStandardSubMaterialVO>emptyList()))).isZero();
        assertThat(dao.insertSetProductRows(batch(null))).isZero();
        assertThat(dao.insertSetProductRows(batch(Collections.<WorkStandardSetProductVO>emptyList()))).isZero();
    }

    private <T extends WorkStandardDetailVO> WorkStandardDetailBatchVO<T> batch(List<T> rows) {
        WorkStandardDetailBatchVO<T> batch = new WorkStandardDetailBatchVO<T>();
        batch.setRows(rows);
        return batch;
    }

    private Map<String, Object> batchParameters() {
        Map<String, Object> row1 = new HashMap<String, Object>();
        row1.put("tenantId", 17L);
        row1.put("workStandardId", 31L);
        row1.put("sortSeq", 1);
        row1.put("actorId", 7L);
        Map<String, Object> row2 = new HashMap<String, Object>(row1);
        row2.put("sortSeq", 2);
        Map<String, Object> parameters = new HashMap<String, Object>();
        parameters.put("rows", Arrays.asList(row1, row2));
        parameters.put("tenantId", 17L);
        parameters.put("workStandardId", 31L);
        return parameters;
    }

    private MappedStatement statement(String id) {
        return configuration.getMappedStatement("WorkStandardDAO." + id);
    }

    private String sql(BoundSql boundSql) {
        return boundSql.getSql().replaceAll("\\s+", " ").trim();
    }
}
