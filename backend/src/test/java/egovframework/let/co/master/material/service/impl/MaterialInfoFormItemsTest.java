package egovframework.let.co.master.material.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.InputStream;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.session.Configuration;
import org.egovframe.rte.fdl.idgnr.EgovIdGnrService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import egovframework.let.co.master.classification.domain.repository.ClassificationDAO;
import egovframework.let.co.master.classification.service.ClassificationSelectionValidator;
import egovframework.let.co.master.material.domain.model.MaterialInfoOptionVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoSaveRequestVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoVO;
import egovframework.let.co.master.material.domain.repository.MaterialInfoDAO;
import egovframework.let.system.policies.service.SystemPolicyService;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

@ExtendWith(MockitoExtension.class)
class MaterialInfoFormItemsTest {
    @Mock MaterialInfoDAO dao;
    @Mock EgovIdGnrService generator;
    @Mock ClassificationDAO classificationDao;
    @Mock SystemPolicyService systemPolicyService;
    MaterialInfoServiceImpl service;

    @BeforeEach
    void setup() {
        service = new MaterialInfoServiceImpl(dao, generator, new ClassificationSelectionValidator(classificationDao),
                systemPolicyService, org.mockito.Mockito.mock(SystemChangeHistoryService.class));
    }

    private MaterialInfoSaveRequestVO payload(String customerCode) {
        MaterialInfoSaveRequestVO p = new MaterialInfoSaveRequestVO();
        p.setMaterialName("생초콜릿");
        p.setMaterialTypeCode("RAW");
        p.setCustomerCode(customerCode);
        return p;
    }

    private void stubInsert() throws Exception {
        when(dao.selectMaterialIdByCode(anyMap())).thenReturn(null);
        when(generator.getNextStringId()).thenReturn("000104");
        when(dao.insertMaterial(anyMap())).thenReturn(104L);
        when(dao.selectMaterialById(anyMap())).thenReturn(new MaterialInfoVO());
    }

    @Test
    void ignoresRemovedFieldsWhenSaving() throws Exception {
        stubInsert();
        MaterialInfoSaveRequestVO p = payload("");
        p.setMaterialEngName("Choco");
        p.setMaterialModelName("M-1");
        p.setSearchItemName("검색");
        p.setAccountingCode("A-1");
        p.setDrawing("D-1");
        p.setManufactory("제조");
        p.setPartNo("P-1");
        p.setItemType("TYPE");

        service.createMaterial(9L, "101", p);

        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(dao).insertMaterial(captured.capture());
        assertThat(captured.getValue()).doesNotContainKeys("materialEngName", "materialModelName", "searchItemName",
                "accountingCode", "drawing", "manufactory", "partNo", "itemType");
    }

    @Test
    void createRejectsAnUnknownManufacturerButAcceptsAKnownOrBlankOne() throws Exception {
        stubInsert();
        when(dao.selectCustomerNameByCode(anyMap())).thenReturn(null, "에프원소프트");

        assertThatThrownBy(() -> service.createMaterial(9L, "101", payload("999999")))
                .hasMessage("제조사(거래처)를 찾을 수 없습니다.");
        verify(dao, never()).insertMaterial(anyMap());

        service.createMaterial(9L, "101", payload("000123"));
        service.createMaterial(9L, "101", payload(" "));
        ArgumentCaptor<Map<String, Object>> lookup = ArgumentCaptor.forClass(Map.class);
        verify(dao, org.mockito.Mockito.times(2)).selectCustomerNameByCode(lookup.capture());
        assertThat(lookup.getAllValues().get(1)).containsEntry("tenantId", 9L).containsEntry("customerCode", "000123");
    }

    @Test
    void updateChecksTheManufacturerOnlyWhenItChanges() throws Exception {
        MaterialInfoVO existing = new MaterialInfoVO();
        existing.setMaterialId(5L);
        existing.setCustomerCode("213235");
        when(dao.selectMaterialById(anyMap())).thenReturn(existing);
        when(dao.updateMaterial(anyMap())).thenReturn(1);
        when(dao.selectCustomerNameByCode(anyMap())).thenReturn(null);

        service.updateMaterial(9L, "101", 5L, payload("213235"));
        service.updateMaterial(9L, "101", 5L, payload(""));
        verify(dao, never()).selectCustomerNameByCode(anyMap());

        assertThatThrownBy(() -> service.updateMaterial(9L, "101", 5L, payload("999999")))
                .hasMessage("제조사(거래처)를 찾을 수 없습니다.");
    }

    @Test
    void listsWarehouseChoicesAfterTheCommonCodeOptions() throws Exception {
        MaterialInfoOptionVO code = new MaterialInfoOptionVO();
        code.setGroupCode("ITEM_TYPE");
        code.setItemCode("RAW");
        MaterialInfoOptionVO warehouse = new MaterialInfoOptionVO();
        warehouse.setGroupCode("WAREHOUSE");
        warehouse.setItemCode("001");
        warehouse.setItemName("자재창고");
        when(dao.selectMaterialOptions(anyMap())).thenReturn(Collections.singletonList(code));
        when(dao.selectWarehouseOptions(anyMap())).thenReturn(Collections.singletonList(warehouse));

        List<MaterialInfoOptionVO> options = service.listOptions(9L);

        assertThat(options).containsExactly(code, warehouse);
    }

    @Test
    void mapperWritesOnlyTheRemainingColumnsAndReadsTheManufacturerName() throws Exception {
        String resource = "egovframework/mapper/let/co/master/material/MaterialInfo_SQL_postgresql.xml";
        Configuration configuration = new Configuration();
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(resource)) {
            new XMLMapperBuilder(stream, configuration, resource, configuration.getSqlFragments()).parse();
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 9L);
        params.put("customerCode", "000123");
        String insert = sql(configuration, "insertMaterial", params);
        String update = sql(configuration, "updateMaterial", params);
        for (String removed : Arrays.asList("material_eng_name", "material_model_name", "search_item_name",
                "accounting_code", "drawing", "manufactory", "part_no", "item_type")) {
            assertThat(insert).as("insert " + removed).doesNotContain(removed);
            assertThat(update).as("update " + removed).doesNotContain(removed);
        }
        assertThat(insert).contains("customer_code", "warehouse_code", "location", "etc", "material_no");
        assertThat(update).contains("customer_code = ?", "warehouse_code = ?", "location = ?", "etc = ?", "material_no = ?");
        assertThat(sql(configuration, "selectMaterialList", params)).contains("AS customer_name", "customer.customer_code");
        assertThat(sql(configuration, "selectCustomerNameByCode", params)).contains("tb_customer_info", "customer_code = ?");
        assertThat(sql(configuration, "selectWarehouseOptions", params)).contains("'WAREHOUSE'", "use_at = 'Y'", "disuse_at = 'N'");
    }

    private static String sql(Configuration configuration, String id, Map<String, Object> params) {
        return configuration.getMappedStatement("MaterialInfoDAO." + id).getBoundSql(params).getSql().replaceAll("\\s+", " ");
    }
}
