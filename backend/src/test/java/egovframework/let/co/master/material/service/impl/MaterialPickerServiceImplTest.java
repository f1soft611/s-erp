package egovframework.let.co.master.material.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import egovframework.let.co.master.itempartnerprice.domain.model.ItemPriceLookupVO;
import egovframework.let.co.master.itempartnerprice.service.ItemPriceLookupService;
import egovframework.let.co.master.material.domain.model.MaterialPickerSearchCondition;
import egovframework.let.co.master.material.domain.model.MaterialPickerVO;
import egovframework.let.co.master.material.domain.repository.MaterialPickerDAO;

class MaterialPickerServiceImplTest {
    private static final Long TENANT = 9L;

    private final MaterialPickerDAO dao = mock(MaterialPickerDAO.class);
    private final ItemPriceLookupService prices = mock(ItemPriceLookupService.class);
    private final MaterialPickerServiceImpl service = new MaterialPickerServiceImpl(dao, prices);

    @BeforeEach
    void stubEmpty() throws Exception {
        when(dao.selectPickerMaterials(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>());
        when(dao.selectPickerChildren(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>());
    }

    private static MaterialPickerVO row(Long id, String code, String type, String parentAt, Long parentId) {
        MaterialPickerVO row = new MaterialPickerVO();
        row.setMaterialId(id);
        row.setMaterialCode(code);
        row.setMaterialTypeCode(type);
        row.setParentAt(parentAt);
        row.setParentMaterialId(parentId);
        return row;
    }

    private static MaterialPickerSearchCondition condition() {
        return new MaterialPickerSearchCondition();
    }

    private static LinkedHashSet<Long> ids(Long... values) {
        return new LinkedHashSet<Long>(Arrays.asList(values));
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> mainParams() throws Exception {
        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectPickerMaterials(captured.capture());
        return captured.getValue();
    }

    // ---- 파라미터 검증 ----

    @Test
    void rejectsBadParameters() {
        MaterialPickerSearchCondition badTrade = condition();
        badTrade.setTradeType("기타");
        assertThatThrownBy(() -> service.listPickerMaterials(TENANT, badTrade)).hasMessageContaining("거래구분");
        MaterialPickerSearchCondition badDate = condition();
        badDate.setBaseDate("2026/12/02");
        assertThatThrownBy(() -> service.listPickerMaterials(TENANT, badDate)).hasMessageContaining("기준일");
        for (String id : new String[] { "abc", "0", "-3", "1.5" }) {
            MaterialPickerSearchCondition badCustomer = condition();
            badCustomer.setCustomerId(id);
            assertThatThrownBy(() -> service.listPickerMaterials(TENANT, badCustomer)).hasMessageContaining("거래처 ID");
        }
        for (String codes : new String[] { "raw", "RAW;DROP", "RAW,Sub", "AAAAAAAAAAAAAAA" }) {
            MaterialPickerSearchCondition badCodes = condition();
            badCodes.setMaterialTypeCodes(codes);
            assertThatThrownBy(() -> service.listPickerMaterials(TENANT, badCodes)).hasMessageContaining("품목계정 코드");
        }
        MaterialPickerSearchCondition tooMany = condition();
        StringBuilder many = new StringBuilder();
        for (int i = 0; i < 21; i++) many.append(i > 0 ? "," : "").append("T").append(i);
        tooMany.setMaterialTypeCodes(many.toString());
        assertThatThrownBy(() -> service.listPickerMaterials(TENANT, tooMany)).hasMessageContaining("최대 20개");
        MaterialPickerSearchCondition longKeyword = condition();
        longKeyword.setKeyword(new String(new char[101]).replace('\0', 'a'));
        assertThatThrownBy(() -> service.listPickerMaterials(TENANT, longKeyword)).hasMessageContaining("검색어");
        assertThatThrownBy(() -> service.listPickerMaterials(null, condition())).hasMessageContaining("테넌트");
    }

    @Test
    void normalizesKeywordAndTypeCodes() throws Exception {
        MaterialPickerSearchCondition c = condition();
        c.setKeyword("  콩  ");
        c.setMaterialTypeCodes(" RAW, SUB ,RAW,, SUPPLY ");
        service.listPickerMaterials(TENANT, c);
        Map<String, Object> params = mainParams();
        assertThat(params).containsEntry("tenantId", TENANT).containsEntry("keyword", "콩")
                .containsEntry("materialTypeCodes", Arrays.asList("RAW", "SUB", "SUPPLY"))
                .containsEntry("mappedOnly", false).containsEntry("limit", 1000);
        assertThat(params.get("mappedIdCsv")).isNull();
        verify(prices, never()).findMappedMaterialIds(any(), any(), any());
    }

    // ---- 연결/전체 조회 ----

    @Test
    void withoutACustomerEverythingIsListedAndNothingIsMapped() throws Exception {
        MaterialPickerVO a = row(1L, "000001", "RAW", "N", null);
        when(dao.selectPickerMaterials(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(a)));
        List<MaterialPickerVO> rows = service.listPickerMaterials(TENANT, condition());
        assertThat(rows).containsExactly(a);
        assertThat(a.getMapped()).isEqualTo("N");
        assertThat(a.getRelatedOnly()).isEqualTo("N");
        verify(prices, never()).findMappedMaterialIds(any(), any(), any());
        verify(prices, never()).findPrices(any(), any(), any(), anyCollection(), any());
    }

    @Test
    void aCustomerLimitsTheListToMappedItemsAndSkipsTheQueryWhenNothingIsMapped() throws Exception {
        MaterialPickerSearchCondition c = condition();
        c.setCustomerId("12");
        when(prices.findMappedMaterialIds(TENANT, 12L, null)).thenReturn(new LinkedHashSet<Long>());
        assertThat(service.listPickerMaterials(TENANT, c)).isEmpty();
        verify(dao, never()).selectPickerMaterials(anyMap());

        when(prices.findMappedMaterialIds(TENANT, 12L, null)).thenReturn(ids(3L, 1L));
        MaterialPickerVO a = row(1L, "000001", "RAW", "N", null);
        when(dao.selectPickerMaterials(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(a)));
        service.listPickerMaterials(TENANT, c);
        Map<String, Object> params = mainParams();
        assertThat(params).containsEntry("mappedOnly", true).containsEntry("mappedIdCsv", "3,1");
        assertThat(a.getMapped()).isEqualTo("Y");
    }

    @Test
    void includeAllListsEverythingAndPutsMappedItemsFirst() throws Exception {
        MaterialPickerSearchCondition c = condition();
        c.setCustomerId("12");
        c.setIncludeAll(true);
        MaterialPickerVO plain = row(1L, "000001", "RAW", "N", null);
        MaterialPickerVO mapped = row(2L, "000002", "RAW", "N", null);
        MaterialPickerVO other = row(3L, "000003", "RAW", "N", null);
        when(prices.findMappedMaterialIds(TENANT, 12L, null)).thenReturn(ids(2L));
        when(dao.selectPickerMaterials(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(plain, mapped, other)));

        List<MaterialPickerVO> rows = service.listPickerMaterials(TENANT, c);

        assertThat(rows).containsExactly(mapped, plain, other);
        assertThat(mapped.getMapped()).isEqualTo("Y");
        assertThat(plain.getMapped()).isEqualTo("N");
        assertThat(mainParams()).containsEntry("mappedOnly", false).containsEntry("mappedIdCsv", "2");
    }

    // ---- 품군의 품규 ----

    @Test
    void childrenOfMatchedParentsAreAddedOnceAndMarkedRelatedOnly() throws Exception {
        MaterialPickerSearchCondition c = condition();
        c.setMaterialTypeCodes("SEMI,PRODUCT");
        MaterialPickerVO parent = row(1L, "000001", "SEMI", "Y", null);
        MaterialPickerVO matchedChild = row(3L, "000003", "PRODUCT", "N", 1L);
        MaterialPickerVO otherChild = row(4L, "000004", "PRODUCT", "N", 1L);
        MaterialPickerVO plain = row(9L, "000009", "SEMI", "N", null);
        when(dao.selectPickerMaterials(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(parent, matchedChild, plain)));
        when(dao.selectPickerChildren(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(matchedChild, otherChild)));

        List<MaterialPickerVO> rows = service.listPickerMaterials(TENANT, c);

        assertThat(rows).extracting(MaterialPickerVO::getMaterialCode).containsExactly("000001", "000003", "000004", "000009");
        assertThat(otherChild.getRelatedOnly()).isEqualTo("Y");
        assertThat(matchedChild.getRelatedOnly()).isEqualTo("N");
        assertThat(parent.getRelatedOnly()).isEqualTo("N");
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectPickerChildren(captured.capture());
        assertThat(captured.getValue()).containsEntry("tenantId", TENANT).containsEntry("parentIds", Arrays.asList(1L))
                .containsEntry("materialTypeCodes", Arrays.asList("SEMI", "PRODUCT"));
    }

    @Test
    void doesNotQueryChildrenWhenNoMatchedItemIsAParent() throws Exception {
        MaterialPickerVO child = row(3L, "000003", "PRODUCT", "N", 1L);
        when(dao.selectPickerMaterials(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(child)));
        service.listPickerMaterials(TENANT, condition());
        verify(dao, never()).selectPickerChildren(anyMap());
    }

    @Test
    void anAddedChildCanBeMappedToo() throws Exception {
        MaterialPickerSearchCondition c = condition();
        c.setCustomerId("12");
        MaterialPickerVO parent = row(1L, "000001", "SEMI", "Y", null);
        MaterialPickerVO child = row(4L, "000004", "PRODUCT", "N", 1L);
        when(prices.findMappedMaterialIds(TENANT, 12L, null)).thenReturn(ids(1L, 4L));
        when(dao.selectPickerMaterials(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(parent)));
        when(dao.selectPickerChildren(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(child)));
        service.listPickerMaterials(TENANT, c);
        assertThat(child.getMapped()).isEqualTo("Y");
        assertThat(child.getRelatedOnly()).isEqualTo("Y");
    }

    // ---- 1000건 제한 ----

    @Test
    void capsTheResultAtOneThousandRowsAfterMerging() throws Exception {
        List<MaterialPickerVO> main = new ArrayList<MaterialPickerVO>();
        for (long i = 1; i <= 1000; i++) {
            main.add(row(i, String.format("%06d", i), "SEMI", i == 1 ? "Y" : "N", null));
        }
        when(dao.selectPickerMaterials(anyMap())).thenReturn(main);
        when(dao.selectPickerChildren(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(
                Arrays.asList(row(5000L, "000999A", "PRODUCT", "N", 1L), row(5001L, "000999B", "PRODUCT", "N", 1L))));
        List<MaterialPickerVO> rows = service.listPickerMaterials(TENANT, condition());
        assertThat(rows).hasSize(1000);
        assertThat(mainParams()).containsEntry("limit", 1000);
    }

    // ---- 단가 ----

    @Test
    void pricesAreFilledOnlyWhenBothTheCustomerAndTheTradeTypeAreGiven() throws Exception {
        MaterialPickerSearchCondition onlyCustomer = condition();
        onlyCustomer.setCustomerId("12");
        MaterialPickerVO a = row(1L, "000001", "RAW", "N", null);
        when(prices.findMappedMaterialIds(TENANT, 12L, null)).thenReturn(ids(1L));
        when(dao.selectPickerMaterials(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(a)));
        service.listPickerMaterials(TENANT, onlyCustomer);
        verify(prices, never()).findPrices(any(), any(), any(), anyCollection(), any());
        assertThat(a.getUnitPrice()).isNull();

        MaterialPickerSearchCondition both = condition();
        both.setCustomerId("12");
        both.setTradeType("매입");
        both.setBaseDate("2026-12-02");
        MaterialPickerVO b = row(1L, "000001", "RAW", "N", null);
        MaterialPickerVO c = row(2L, "000002", "RAW", "N", null);
        when(prices.findMappedMaterialIds(TENANT, 12L, "매입")).thenReturn(ids(1L, 2L));
        when(dao.selectPickerMaterials(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(b, c)));
        ItemPriceLookupVO price = new ItemPriceLookupVO();
        price.setUnitPrice(new BigDecimal("1500"));
        price.setCurrency("KRW");
        price.setTaxType("TAXABLE");
        price.setVatIncludedAt("N");
        price.setForeignUnitPrice(new BigDecimal("1.5"));
        Map<Long, ItemPriceLookupVO> found = new HashMap<Long, ItemPriceLookupVO>();
        found.put(1L, price);
        when(prices.findPrices(eq(TENANT), eq("매입"), eq(12L), anyCollection(), eq(LocalDate.of(2026, 12, 2)))).thenReturn(found);

        service.listPickerMaterials(TENANT, both);

        assertThat(b.getUnitPrice()).isEqualByComparingTo("1500");
        assertThat(b.getCurrency()).isEqualTo("KRW");
        assertThat(b.getTaxType()).isEqualTo("TAXABLE");
        assertThat(b.getVatIncludedAt()).isEqualTo("N");
        assertThat(b.getForeignUnitPrice()).isEqualByComparingTo("1.5");
        assertThat(c.getUnitPrice()).isNull();
        verify(prices).findPrices(eq(TENANT), eq("매입"), eq(12L), eq(Arrays.asList(1L, 2L)), eq(LocalDate.of(2026, 12, 2)));
    }

    @Test
    void anEmptyResultSkipsEveryFollowUpQuery() throws Exception {
        MaterialPickerSearchCondition c = condition();
        c.setCustomerId("12");
        c.setTradeType("매출");
        c.setIncludeAll(true);
        when(prices.findMappedMaterialIds(TENANT, 12L, "매출")).thenReturn(ids(1L));
        assertThat(service.listPickerMaterials(TENANT, c)).isEqualTo(Collections.emptyList());
        verify(dao, never()).selectPickerChildren(anyMap());
        verify(prices, never()).findPrices(any(), any(), any(), anyCollection(), any());
    }

    @Test
    void hierarchyOnlyPassesFlagsAndAddsTheMissingParentAsRelatedOnly() throws Exception {
        MaterialPickerVO child = row(104L, "000104", "SEMI", "N", 7L);
        when(dao.selectPickerMaterials(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(child)));
        MaterialPickerVO parent = row(7L, "000007", "SEMI", "Y", null);
        when(dao.selectPickerByIds(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(parent)));
        MaterialPickerSearchCondition condition = condition();
        condition.setHierarchyOnly(true);
        condition.setIncludeWorkStandard(true);

        List<MaterialPickerVO> result = service.listPickerMaterials(TENANT, condition);

        assertThat(result).extracting(MaterialPickerVO::getMaterialId).containsExactly(7L, 104L);
        assertThat(result.get(0).getRelatedOnly()).isEqualTo("Y");
        assertThat(result.get(1).getRelatedOnly()).isEqualTo("N");
        ArgumentCaptor<Map<String, Object>> main = ArgumentCaptor.forClass((Class) Map.class);
        verify(dao).selectPickerMaterials(main.capture());
        assertThat(main.getValue()).containsEntry("hierarchyOnly", true).containsEntry("includeWorkStandard", true);
        ArgumentCaptor<Map<String, Object>> byIds = ArgumentCaptor.forClass((Class) Map.class);
        verify(dao).selectPickerByIds(byIds.capture());
        assertThat(byIds.getValue()).containsEntry("ids", Arrays.asList(7L)).containsEntry("includeWorkStandard", true);
    }

    @Test
    void marksOnlyMissingProductAncestorsAsContextForTheOptInRequest() throws Exception {
        MaterialPickerSearchCondition c = condition();
        c.setKeyword("child");
        c.setMaterialTypeCodes("PRODUCT");
        c.setIncludeParentContext(true);
        MaterialPickerVO productChild = row(104L, "000104", "PRODUCT", "N", 7L);
        MaterialPickerVO family = row(7L, "000007", "PRODUCT", "Y", null);
        when(dao.selectPickerMaterials(anyMap())).thenReturn(Arrays.asList(productChild));
        when(dao.selectPickerByIds(anyMap())).thenReturn(Arrays.asList(family));

        assertThat(service.listPickerMaterials(TENANT, c)).containsExactly(family, productChild);
        assertThat(family).hasFieldOrPropertyWithValue("parentContextOnly", true);
        assertThat(productChild).hasFieldOrPropertyWithValue("parentContextOnly", false);
        assertThat(family.getRelatedOnly()).isEqualTo("Y");

        c.setIncludeParentContext(false);
        c.setHierarchyOnly(true);
        service.listPickerMaterials(TENANT, c);
        assertThat(family).hasFieldOrPropertyWithValue("parentContextOnly", false);
    }

    @Test
    void includesFilteredParentAsContextWithoutDroppingStandaloneProducts() throws Exception {
        MaterialPickerSearchCondition c = condition();
        c.setMaterialTypeCodes("PRODUCT");
        c.setIncludeParentContext(true);

        MaterialPickerVO productChild = row(104L, "000104", "PRODUCT", "N", 7L);
        MaterialPickerVO standalone = row(105L, "000105", "PRODUCT", "N", null);
        when(dao.selectPickerMaterials(anyMap()))
                .thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(productChild, standalone)));
        MaterialPickerVO family = row(7L, "000007", "SEMI", "Y", null);
        when(dao.selectPickerByIds(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(family)));

        List<MaterialPickerVO> rows = service.listPickerMaterials(TENANT, c);

        assertThat(rows).containsExactly(family, productChild, standalone);
        assertThat(family.getRelatedOnly()).isEqualTo("Y");
        assertThat(productChild.getRelatedOnly()).isEqualTo("N");
        assertThat(standalone.getRelatedOnly()).isEqualTo("N");
        assertThat(mainParams()).containsEntry("materialTypeCodes", Arrays.asList("PRODUCT"));
        verify(dao).selectPickerByIds(anyMap());
    }

    @Test
    void parentsAreNotLookedUpWithoutHierarchyOnly() throws Exception {
        MaterialPickerVO child = row(104L, "000104", "SEMI", "N", 7L);
        when(dao.selectPickerMaterials(anyMap())).thenReturn(new ArrayList<MaterialPickerVO>(Arrays.asList(child)));

        List<MaterialPickerVO> result = service.listPickerMaterials(TENANT, condition());

        assertThat(result).hasSize(1);
        verify(dao, never()).selectPickerByIds(anyMap());
    }
}
