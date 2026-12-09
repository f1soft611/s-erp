package egovframework.let.stock.opening.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.location.service.LocationService;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.common.DecimalPolicyTestSupport;
import egovframework.let.materials.lot.domain.model.MaterialLotVO;
import egovframework.let.stock.opening.domain.model.StockOpeningDetailSaveRequestVO;
import egovframework.let.stock.opening.domain.model.StockOpeningDetailVO;
import egovframework.let.stock.opening.domain.model.StockOpeningImportResultRowVO;
import egovframework.let.stock.opening.domain.model.StockOpeningImportRowVO;
import egovframework.let.stock.opening.domain.model.StockOpeningSaveRequestVO;
import egovframework.let.stock.opening.domain.model.StockOpeningVO;
import egovframework.let.stock.opening.domain.repository.StockOpeningDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

/** 기초재고 저장 검증·재고 반영·변경 이력·엑셀 검증. 사양서 20261205_001 6·8·12절. */
class StockOpeningServiceImplTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";
    private static final Long OPENING_ID = 500L;
    private static final LocalDate TODAY = LocalDate.now();

    private final StockOpeningDAO dao = mock(StockOpeningDAO.class);
    private final IdSequenceService idSequence = mock(IdSequenceService.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private final LocationService locationService = mock(LocationService.class);
    private final StockOpeningStockRecorder recorder = mock(StockOpeningStockRecorder.class);
    private StockOpeningServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new StockOpeningServiceImpl(dao, idSequence, DecimalPolicyTestSupport.policyService(), history,
                locationService, recorder);
        MaterialLotVO lot = new MaterialLotVO();
        lot.setLotId(77L);
        lot.setLotNo("A000001");
        lenient().when(recorder.issueLot(any(), any(), any(), any(), any())).thenReturn(lot);
        lenient().when(dao.existsMaterial(anyMap())).thenReturn(true);
        lenient().when(dao.existsWarehouse(anyMap())).thenReturn(true);
        lenient().when(idSequence.nextValueInNewTransaction(anyString(), anyString(), anyString())).thenReturn(1L);
        lenient().when(locationService.isWmsEnabled(anyLong())).thenReturn(false);
        lenient().when(locationService.resolveInboundLocation(anyLong(), anyBoolean(), any(), any(), any(), any(), any()))
                .thenReturn("");
        lenient().when(dao.insertHeader(anyMap())).thenReturn(OPENING_ID);
        lenient().when(dao.insertDetail(anyMap())).thenReturn(501L);
        lenient().when(dao.selectDetails(anyMap())).thenReturn(Collections.<StockOpeningDetailVO>emptyList());
        lenient().when(dao.updateHeader(anyMap())).thenReturn(1);
        lenient().when(dao.cancelHeader(anyMap())).thenReturn(1);
        lenient().when(dao.deleteDetail(anyMap())).thenReturn(1);
        lenient().when(dao.updateDetail(anyMap())).thenReturn(1);
    }

    @Test
    void createRecordsStockAndHistoryAfterTheWrites() throws Exception {
        StockOpeningVO saved = opening("Y");
        when(dao.selectHeader(anyMap())).thenReturn(saved);

        StockOpeningVO result = service.createOpening(TENANT, USER, request(TODAY, row(null, 5L, 30L, "10")));

        assertThat(result).isSameAs(saved);
        verify(recorder).recordOpening(eq(TENANT), eq(USER), eq(OPENING_ID),
                eq("SB-" + TODAY.toString().replace("-", "") + "-0001"), eq(TODAY), eq(501L), eq(5L), eq(30L), eq(""),
                eq(new BigDecimal("10")), eq(77L));
        verify(history).recordCreate(eq(ChangeDoc.STOCK_OPENING), eq(TENANT), eq(USER), eq(OPENING_ID),
                anyString(), same(saved));
    }

    @Test
    void quantityDecimalsFollowTheStockPolicyNotMaterials() throws Exception {
        // 재고관리는 GRID_DECIMAL_STOCK을 쓴다. MATERIALS(수량 0자리)가 아니라 STOCK(수량 3자리)으로 검증해야 한다.
        Map<String, Map<String, Object>> policies = new HashMap<String, Map<String, Object>>();
        policies.put("MATERIALS", quantityRules(0));
        policies.put("STOCK", quantityRules(3));
        SystemPolicyService policyService = mock(SystemPolicyService.class);
        when(policyService.getGridDecimals(any())).thenReturn(policies);
        StockOpeningServiceImpl stockPolicyService = new StockOpeningServiceImpl(dao, idSequence, policyService, history,
                locationService, recorder);
        when(dao.selectHeader(anyMap())).thenReturn(opening("Y"));

        stockPolicyService.createOpening(TENANT, USER, request(TODAY, row(null, 5L, 30L, "10.125")));

        verify(recorder).recordOpening(any(), any(), any(), any(), any(), any(), any(), any(), any(),
                eq(new BigDecimal("10.125")), any());
    }

    @Test
    void createIssuesLotsInMaterialOrderAndLocksStockBeforeSavingRows() throws Exception {
        when(dao.selectHeader(anyMap())).thenReturn(opening("Y"));
        MaterialLotVO lot9 = new MaterialLotVO();
        lot9.setLotId(90L);
        MaterialLotVO lot3 = new MaterialLotVO();
        lot3.setLotId(30L);
        when(recorder.issueLot(eq(TENANT), eq(USER), eq(9L), any(), any())).thenReturn(lot9);
        when(recorder.issueLot(eq(TENANT), eq(USER), eq(3L), any(), any())).thenReturn(lot3);

        // 행 순서는 품목 9 → 3 이지만 LOT 발급은 3 → 9, 현재고 잠금은 한 번(정렬은 서비스 계층에서)
        service.createOpening(TENANT, USER, request(TODAY, row(null, 9L, 30L, "1"), row(null, 3L, 30L, "2")));

        org.mockito.InOrder inOrder = org.mockito.Mockito.inOrder(recorder);
        inOrder.verify(recorder).issueLot(eq(TENANT), eq(USER), eq(3L), any(), any());
        inOrder.verify(recorder).issueLot(eq(TENANT), eq(USER), eq(9L), any(), any());
        inOrder.verify(recorder).lockStock(eq(TENANT), org.mockito.ArgumentMatchers.isNull(),
                org.mockito.ArgumentMatchers.argThat(keys -> keys.size() == 2));
        inOrder.verify(recorder, org.mockito.Mockito.times(2)).recordOpening(any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any());
    }

    @Test
    void createRejectsAFutureOpeningDate() throws Exception {
        assertThatThrownBy(() -> service.createOpening(TENANT, USER, request(TODAY.plusDays(1), row(null, 5L, 30L, "1"))))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        verifyNoInteractions(recorder, history);
    }

    @Test
    void createRejectsNonPositiveQuantityAndEmptyDetails() throws Exception {
        assertThatThrownBy(() -> service.createOpening(TENANT, USER, request(TODAY, row(null, 5L, 30L, "0"))))
                .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.createOpening(TENANT, USER, request(TODAY)))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(recorder, history);
    }

    @Test
    void createRejectsDuplicateWarehouseLocationMaterialAndManufactureDate() throws Exception {
        assertThatThrownBy(() -> service.createOpening(TENANT, USER,
                request(TODAY, row(null, 5L, 30L, "1"), row(null, 5L, 30L, "2"))))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        verifyNoInteractions(recorder);
    }

    @Test
    void sameKeyWithDifferentManufactureDatesIsAllowed() throws Exception {
        when(dao.selectHeader(anyMap())).thenReturn(opening("Y"));
        StockOpeningDetailSaveRequestVO a = row(null, 5L, 30L, "1");
        a.setManufactureDt(TODAY.minusDays(10));
        StockOpeningDetailSaveRequestVO b = row(null, 5L, 30L, "2");
        b.setManufactureDt(TODAY.minusDays(5));

        service.createOpening(TENANT, USER, request(TODAY, a, b));

        verify(recorder, org.mockito.Mockito.times(2)).recordOpening(any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any());
    }

    @Test
    void createRejectsUnusableWarehouseAndMaterial() throws Exception {
        when(dao.existsWarehouse(anyMap())).thenReturn(false);
        assertThatThrownBy(() -> service.createOpening(TENANT, USER, request(TODAY, row(null, 5L, 30L, "1"))))
                .isInstanceOf(ResponseStatusException.class);
        when(dao.existsWarehouse(anyMap())).thenReturn(true);
        when(dao.existsMaterial(anyMap())).thenReturn(false);
        assertThatThrownBy(() -> service.createOpening(TENANT, USER, request(TODAY, row(null, 5L, 30L, "1"))))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(recorder, history);
    }

    @Test
    void cancelReversesEveryRowThenRecordsHistory() throws Exception {
        StockOpeningVO header = opening("Y");
        header.setDetails(new ArrayList<StockOpeningDetailVO>(Arrays.asList(detail(501L, 5L, 30L, "10"))));
        when(dao.selectHeaderForUpdate(anyMap())).thenReturn(header);
        when(dao.selectHeader(anyMap())).thenReturn(header);
        when(dao.selectDetails(anyMap())).thenReturn(header.getDetails());

        service.cancelOpening(TENANT, USER, OPENING_ID);

        verify(recorder).reverseDetail(TENANT, USER, 501L);
        verify(dao).cancelHeader(anyMap());
        verify(history).recordUpdate(eq(ChangeDoc.STOCK_OPENING), eq(TENANT), eq(USER), eq(OPENING_ID), anyString(),
                any(), any());
    }

    @Test
    void cancelOfAMissingOrCanceledDocumentIsNotFound() throws Exception {
        when(dao.selectHeaderForUpdate(anyMap())).thenReturn(null);
        assertThatThrownBy(() -> service.cancelOpening(TENANT, USER, OPENING_ID))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
        verifyNoInteractions(recorder, history);
    }

    @Test
    void updateRejectsChangingTheMaterialOfASavedRow() throws Exception {
        StockOpeningVO header = opening("Y");
        StockOpeningDetailVO existing = detail(501L, 5L, 30L, "10");
        when(dao.selectHeaderForUpdate(anyMap())).thenReturn(header);
        when(dao.selectDetails(anyMap())).thenReturn(Arrays.asList(existing));

        assertThatThrownBy(() -> service.updateOpening(TENANT, USER, OPENING_ID,
                request(TODAY, row(501L, 6L, 30L, "10"))))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        verify(recorder, never()).repostDetail(any(), any(), any(), any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void updateRepostsOnlyChangedRowsAndReversesRemovedRows() throws Exception {
        StockOpeningVO header = opening("Y");
        StockOpeningDetailVO keep = detail(501L, 5L, 30L, "10");
        StockOpeningDetailVO changed = detail(502L, 6L, 30L, "10");
        StockOpeningDetailVO removed = detail(503L, 7L, 30L, "10");
        when(dao.selectHeaderForUpdate(anyMap())).thenReturn(header);
        when(dao.selectHeader(anyMap())).thenReturn(header);
        when(dao.selectDetails(anyMap())).thenReturn(Arrays.asList(keep, changed, removed));

        service.updateOpening(TENANT, USER, OPENING_ID,
                request(TODAY, row(501L, 5L, 30L, "10"), row(502L, 6L, 30L, "8")));

        verify(recorder).reverseDetail(TENANT, USER, 503L);
        verify(recorder).repostDetail(eq(TENANT), eq(USER), eq(OPENING_ID), anyString(), eq(TODAY), eq(502L), eq(6L),
                eq(30L), eq(""), eq(new BigDecimal("8")));
        verify(recorder, never()).repostDetail(any(), any(), any(), any(), any(), eq(501L), any(), any(), any(), any());
        verify(history).recordUpdate(eq(ChangeDoc.STOCK_OPENING), eq(TENANT), eq(USER), eq(OPENING_ID), anyString(),
                any(), any());
    }

    @Test
    void importValidationReportsUnknownCodesQuantityDateAndDuplicates() throws Exception {
        StockOpeningImportResultRowVO material = new StockOpeningImportResultRowVO();
        material.setMaterialId(5L);
        material.setMaterialCode("M-1");
        StockOpeningImportResultRowVO warehouse = new StockOpeningImportResultRowVO();
        warehouse.setWarehouseId(30L);
        warehouse.setWarehouseCode("W-1");
        when(dao.selectMaterialByCode(anyMap())).thenAnswer(inv -> {
            java.util.Map<?, ?> p = (java.util.Map<?, ?>) inv.getArgument(0);
            return "M-1".equals(p.get("code")) ? material : null;
        });
        when(dao.selectWarehouseByCode(anyMap())).thenAnswer(inv -> {
            java.util.Map<?, ?> p = (java.util.Map<?, ?>) inv.getArgument(0);
            return "W-1".equals(p.get("code")) ? warehouse : null;
        });

        List<StockOpeningImportResultRowVO> results = service.validateImport(TENANT, Arrays.asList(
                importRow(2, "W-1", "M-1", "10", null),
                importRow(3, "W-1", "M-1", "5", null),
                importRow(4, "W-9", "M-9", "abc", "2026/01/01"),
                importRow(5, "W-1", "M-1", "-1", TODAY.plusDays(2).toString())));

        assertThat(results).hasSize(4);
        assertThat(results.get(0).getErrors()).isEmpty();
        assertThat(results.get(1).getErrors()).anyMatch(e -> e.contains("중복"));
        assertThat(results.get(2).getErrors()).hasSizeGreaterThanOrEqualTo(4);
        assertThat(results.get(3).getErrors()).anyMatch(e -> e.contains("0보다")).anyMatch(e -> e.contains("제조일"));
    }

    @Test
    void importValidationRejectsEmptyAndOversizedInput() throws Exception {
        assertThatThrownBy(() -> service.validateImport(TENANT, Collections.<StockOpeningImportRowVO>emptyList()))
                .isInstanceOf(ResponseStatusException.class);
        List<StockOpeningImportRowVO> many = new ArrayList<StockOpeningImportRowVO>();
        for (int i = 0; i < StockOpeningServiceImpl.MAX_ROWS + 1; i++) {
            many.add(importRow(i + 2, "W-1", "M-1", "1", null));
        }
        assertThatThrownBy(() -> service.validateImport(TENANT, many)).isInstanceOf(ResponseStatusException.class);
    }

    private static StockOpeningImportRowVO importRow(int number, String warehouse, String material, String qty,
            String manufactureDt) {
        StockOpeningImportRowVO row = new StockOpeningImportRowVO();
        row.setSourceRowNumber(number);
        row.setWarehouseCode(warehouse);
        row.setMaterialCode(material);
        row.setOpeningQty(qty);
        row.setManufactureDt(manufactureDt);
        return row;
    }

    private static Map<String, Object> quantityRules(int numberPlaces) {
        Map<String, Object> rules = new HashMap<String, Object>();
        for (String type : new String[] { "number", "decimal", "currency" }) {
            Map<String, Object> rule = new HashMap<String, Object>();
            rule.put("places", "number".equals(type) ? numberPlaces : 2);
            rule.put("rounding", "HALF_UP");
            rule.put("trailingZeros", "FIXED");
            rules.put(type, rule);
        }
        return rules;
    }

    private static StockOpeningSaveRequestVO request(LocalDate date, StockOpeningDetailSaveRequestVO... rows) {
        StockOpeningSaveRequestVO request = new StockOpeningSaveRequestVO();
        request.setOpeningDt(date);
        request.setDetails(new ArrayList<StockOpeningDetailSaveRequestVO>(Arrays.asList(rows)));
        return request;
    }

    private static StockOpeningDetailSaveRequestVO row(Long id, Long materialId, Long warehouseId, String qty) {
        StockOpeningDetailSaveRequestVO row = new StockOpeningDetailSaveRequestVO();
        row.setStockOpeningDetailId(id);
        row.setMaterialId(materialId);
        row.setWarehouseId(warehouseId);
        row.setOpeningQty(new BigDecimal(qty));
        return row;
    }

    private static StockOpeningDetailVO detail(Long id, Long materialId, Long warehouseId, String qty) {
        StockOpeningDetailVO vo = new StockOpeningDetailVO();
        vo.setStockOpeningDetailId(id);
        vo.setMaterialId(materialId);
        vo.setWarehouseId(warehouseId);
        vo.setLocationCode("");
        vo.setOpeningQty(new BigDecimal(qty));
        return vo;
    }

    private static StockOpeningVO opening(String useAt) {
        StockOpeningVO vo = new StockOpeningVO();
        vo.setStockOpeningId(OPENING_ID);
        vo.setOpeningNo("SB-" + TODAY.toString().replace("-", "") + "-0001");
        vo.setOpeningDt(TODAY);
        vo.setUseAt(useAt);
        vo.setDetails(new ArrayList<StockOpeningDetailVO>());
        return vo;
    }
}
