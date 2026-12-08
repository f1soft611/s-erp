package egovframework.let.co.master.material.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.InputStream;
import java.math.BigDecimal;
import java.util.Collections;
import java.util.HashMap;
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
import egovframework.let.co.master.material.domain.model.MaterialInfoSaveRequestVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoVO;
import egovframework.let.co.master.material.domain.repository.MaterialInfoDAO;
import egovframework.let.system.policies.service.SystemPolicyService;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

@ExtendWith(MockitoExtension.class)
class MaterialInfoPackagingTest {
    @Mock MaterialInfoDAO dao;
    @Mock EgovIdGnrService generator;
    @Mock ClassificationDAO classificationDao;
    @Mock SystemPolicyService systemPolicyService;
    MaterialInfoServiceImpl service;

    @BeforeEach
    void setup() throws Exception {
        service = new MaterialInfoServiceImpl(dao, generator, new ClassificationSelectionValidator(classificationDao),
                systemPolicyService, org.mockito.Mockito.mock(SystemChangeHistoryService.class));
        org.mockito.Mockito.lenient().when(dao.selectMaterialIdByCode(anyMap())).thenReturn(null);
        org.mockito.Mockito.lenient().when(dao.selectMaterialById(anyMap())).thenReturn(new MaterialInfoVO());
        org.mockito.Mockito.lenient().when(generator.getNextStringId()).thenReturn("000104");
        org.mockito.Mockito.lenient().when(dao.insertMaterial(anyMap())).thenReturn(104L);
    }

    private static void assertNumber(Map<String, Object> params, String key, String expected) {
        assertThat((BigDecimal) params.get(key)).as(key).isEqualByComparingTo(expected);
    }

    private static BigDecimal d(String value) {
        return new BigDecimal(value);
    }

    private MaterialInfoSaveRequestVO payload(String unit, String pkgWeight, String pkgQty) {
        MaterialInfoSaveRequestVO p = new MaterialInfoSaveRequestVO();
        p.setMaterialName("생초콜릿");
        p.setMaterialTypeCode("PRODUCT");
        p.setMaterialDivisionCode("ETC");
        if (unit != null) p.setMaterialWeight(d(unit));
        if (pkgWeight != null) p.setPkgWeight(d(pkgWeight));
        if (pkgQty != null) p.setPkgQty(d(pkgQty));
        return p;
    }

    private void usePlaces(int places) throws Exception {
        Map<String, Object> decimal = new HashMap<String, Object>();
        decimal.put("places", places);
        decimal.put("rounding", "HALF_UP");
        Map<String, Object> module = new HashMap<String, Object>();
        module.put("decimal", decimal);
        when(systemPolicyService.getGridDecimals(9L)).thenReturn(Collections.singletonMap("COMMON", module));
    }

    private Map<String, Object> savedParams() throws Exception {
        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(dao).insertMaterial(captured.capture());
        return captured.getValue();
    }

    @Test
    void calculatesTheExampleInBothDirections() throws Exception {
        // 단위중량 5에서 PKG중량 10 → PKG수량 2, PKG수량 2 → PKG중량 10
        service.createMaterial(9L, "101", payload("5", "10", "2"));
        Map<String, Object> saved = savedParams();
        assertNumber(saved, "materialWeight", "5");
        assertNumber(saved, "pkgWeight", "10");
        assertNumber(saved, "pkgQty", "2");
    }

    @Test
    void acceptsAValueThatIsTheRoundedResultOfEitherDirection() throws Exception {
        usePlaces(3);
        // 10 ÷ 3 = 3.333… → 3.333 (수량을 중량에서 계산)
        service.createMaterial(9L, "101", payload("3", "10", "3.333"));
        // 3.333 × 3 = 9.999 (중량을 수량에서 계산)
        service.createMaterial(9L, "101", payload("3", "9.999", "3.333"));
        verify(dao, org.mockito.Mockito.times(2)).insertMaterial(anyMap());
    }

    @Test
    void usesThePolicyPlacesForTheRoundedComparison() throws Exception {
        usePlaces(4);
        service.createMaterial(9L, "101", payload("3", "10", "3.3333"));
        assertNumber(savedParams(), "pkgQty", "3.3333");
    }

    @Test
    void rejectsPackageValuesThatDoNotMatchTheUnitWeight() throws Exception {
        assertThatThrownBy(() -> service.createMaterial(9L, "101", payload("5", "10", "3")))
                .hasMessage("PKG중량·PKG수량이 단위중량과 맞지 않습니다.");
        verify(dao, never()).insertMaterial(anyMap());
    }

    @Test
    void requiresBothPackageValuesAndAUnitWeight() throws Exception {
        assertThatThrownBy(() -> service.createMaterial(9L, "101", payload("5", "10", null)))
                .hasMessage("PKG중량과 PKG수량은 함께 입력해 주세요.");
        assertThatThrownBy(() -> service.createMaterial(9L, "101", payload("5", null, "2")))
                .hasMessage("PKG중량과 PKG수량은 함께 입력해 주세요.");
        assertThatThrownBy(() -> service.createMaterial(9L, "101", payload(null, "10", "2")))
                .hasMessage("PKG중량·PKG수량은 단위중량을 먼저 입력해야 합니다.");
        assertThatThrownBy(() -> service.createMaterial(9L, "101", payload("0", "10", "2")))
                .hasMessage("PKG중량·PKG수량은 단위중량을 먼저 입력해야 합니다.");
        verify(dao, never()).insertMaterial(anyMap());
    }

    @Test
    void rejectsNegativeValuesAndMorePlacesThanThePolicyAllows() throws Exception {
        assertThatThrownBy(() -> service.createMaterial(9L, "101", payload("-1", null, null)))
                .hasMessage("단위중량은 0 이상이어야 합니다.");
        assertThatThrownBy(() -> service.createMaterial(9L, "101", payload("5", "-10", "-2")))
                .hasMessage("PKG중량은 0 이상이어야 합니다.");
        usePlaces(3);
        assertThatThrownBy(() -> service.createMaterial(9L, "101", payload("1.2345", null, null)))
                .hasMessageContaining("소수 3자리");
        verify(dao, never()).insertMaterial(anyMap());
    }

    @Test
    void savesAnExistingStyleItemWithOnlyAUnitWeightOrNone() throws Exception {
        service.createMaterial(9L, "101", payload("1001", null, null));
        service.createMaterial(9L, "101", payload(null, null, null));
        verify(dao, org.mockito.Mockito.times(2)).insertMaterial(anyMap());
    }

    @Test
    void mapperStoresThePackageColumnsAsNumeric() throws Exception {
        String resource = "egovframework/mapper/let/co/master/material/MaterialInfo_SQL_postgresql.xml";
        Configuration configuration = new Configuration();
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(resource)) {
            new XMLMapperBuilder(stream, configuration, resource, configuration.getSqlFragments()).parse();
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 9L);
        for (String id : new String[] {"insertMaterial", "updateMaterial", "selectMaterialList"}) {
            String sql = configuration.getMappedStatement("MaterialInfoDAO." + id).getBoundSql(params).getSql().replaceAll("\\s+", " ");
            assertThat(sql).as(id).contains("pkg_weight", "pkg_qty", "material_weight");
        }
        String update = configuration.getMappedStatement("MaterialInfoDAO.updateMaterial").getBoundSql(params).getSql().replaceAll("\\s+", " ");
        assertThat(update).contains("pkg_weight = ?", "pkg_qty = ?");
    }
}
