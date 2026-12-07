package egovframework.let.materials.outbound.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundLotSuggestionVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundRequestRowVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundStockLotVO;
import egovframework.let.materials.outbound.create.domain.repository.PurchaseOutboundDAO;
import egovframework.let.materials.outbound.create.domain.repository.PurchaseOutboundStockDAO;

/** 출고 LOT 도움창과 FEFO 분할 제안. 사양서 20261205_002 5절. */
class PurchaseOutboundStockServiceImplTest {

    private static final Long TENANT = 1L;

    private PurchaseOutboundStockDAO stockDao;
    private PurchaseOutboundDAO outboundDao;
    private PurchaseOutboundStockServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        stockDao = mock(PurchaseOutboundStockDAO.class);
        outboundDao = mock(PurchaseOutboundDAO.class);
        service = new PurchaseOutboundStockServiceImpl(stockDao, outboundDao);
        when(outboundDao.existsWarehouse(anyMap())).thenReturn(true);
        when(outboundDao.selectRequestRows(anyMap())).thenReturn(Arrays.asList(requestRow("10", "4", "N")));
    }

    @Test
    void lotsAreSortedByExpiryThenNullExpiryLastThenReceiptLotAndLocation() throws Exception {
        when(stockDao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(5L, "", null, "2026-01-01", "1"),
                lot(4L, "", "2027-03-01", "2026-02-01", "1"),
                lot(3L, "B", "2027-01-01", "2026-03-01", "1"),
                lot(2L, "A", "2027-01-01", "2026-03-01", "1"),
                lot(1L, "Z", "2027-01-01", "2026-01-01", "1")));

        List<PurchaseOutboundStockLotVO> lots = service.listStockLots(TENANT, 101L, 5L, null, null);

        assertThat(ids(lots)).containsExactly(1L, 2L, 3L, 4L, 5L);
    }

    @Test
    void lotsAreSortedByExpiryThenManufactureThenReceipt() throws Exception {
        when(stockDao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(9L, null, null, "2026-01-01"),
                lot(8L, null, null, "2026-02-01"),
                lot(7L, null, "2026-09-01", "2026-01-05"),
                lot(6L, null, "2026-08-01", "2026-03-01"),
                lot(5L, "2027-01-01", null, "2026-01-01"),
                lot(4L, "2027-01-01", "2026-10-01", "2026-01-01"),
                lot(3L, "2027-01-01", "2026-06-01", "2026-05-01"),
                lot(2L, "2027-01-01", "2026-06-01", "2026-02-01"),
                lot(1L, "2026-12-01", "2026-11-01", "2026-12-01")));

        List<PurchaseOutboundStockLotVO> lots = service.listStockLots(TENANT, 101L, 5L, null, null);

        // 소비기한 있는 LOT: 소비기한 → 제조일(없으면 뒤) → 입고일. 소비기한 없는 LOT: 제조일(없으면 뒤) → 입고일.
        assertThat(ids(lots)).containsExactly(1L, 2L, 3L, 4L, 5L, 6L, 7L, 9L, 8L);
    }

    @Test
    void sameLotInSeveralLocationsIsOrderedByLocationCode() throws Exception {
        when(stockDao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(1L, "B-02", "2027-01-01", "2026-01-01", "3"),
                lot(1L, "A-01", "2027-01-01", "2026-01-01", "3")));

        List<PurchaseOutboundStockLotVO> lots = service.listStockLots(TENANT, 101L, 5L, null, null);

        assertThat(lots.get(0).getLocationCode()).isEqualTo("A-01");
    }

    @Test
    void listStockLotsPassesFiltersAndRequiresMaterialAndWarehouse() throws Exception {
        when(stockDao.selectStockLots(anyMap())).thenReturn(Collections.<PurchaseOutboundStockLotVO>emptyList());

        service.listStockLots(TENANT, 101L, 5L, " A-01 ", 77L);

        ArgumentCaptor<Map<String, Object>> params = mapCaptor();
        verify(stockDao).selectStockLots(params.capture());
        assertThat(params.getValue()).containsEntry("materialId", 101L).containsEntry("warehouseId", 5L)
                .containsEntry("locationCode", "A-01").containsEntry("excludeOutboundId", 77L);
        assertBadRequest(() -> service.listStockLots(TENANT, null, 5L, null, null));
        assertBadRequest(() -> service.listStockLots(TENANT, 101L, null, null, null));
    }

    @Test
    void suggestionFillsTheRemainderFefoAndSplitsAcrossLots() throws Exception {
        // 의뢰 10, 다른 출고 4 -> 잔량 6. 첫 LOT 4, 두 번째 LOT 5
        when(stockDao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(2L, "", "2027-06-01", "2026-02-01", "5"),
                lot(1L, "", "2027-01-01", "2026-01-01", "4")));

        PurchaseOutboundLotSuggestionVO result = service.suggestLots(TENANT, 400L, 5L, null, null);

        assertThat(result.getRows()).hasSize(2);
        assertThat(result.getRows().get(0).getLotId()).isEqualTo(1L);
        assertThat(result.getRows().get(0).getOutboundQty()).isEqualByComparingTo("4");
        assertThat(result.getRows().get(1).getLotId()).isEqualTo(2L);
        assertThat(result.getRows().get(1).getOutboundQty()).isEqualByComparingTo("2");
        assertThat(result.getRequestedQty()).isEqualByComparingTo("6");
        assertThat(result.getSuggestedQty()).isEqualByComparingTo("6");
        assertThat(result.getShortageQty()).isEqualByComparingTo("0");
        assertThat(result.getMaterialId()).isEqualTo(101L);
        assertThat(result.getPurchaseOutboundRequestDetailId()).isEqualTo(400L);
    }

    @Test
    void suggestionFillsWhatIsPossibleAndReportsTheShortage() throws Exception {
        when(stockDao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(1L, "", null, "2026-01-01", "2"), lot(2L, "", null, "2026-02-01", "1")));

        PurchaseOutboundLotSuggestionVO result = service.suggestLots(TENANT, 400L, 5L, new BigDecimal("5"), null);

        assertThat(result.getSuggestedQty()).isEqualByComparingTo("3");
        assertThat(result.getShortageQty()).isEqualByComparingTo("2");
        assertThat(result.getRows()).hasSize(2);
    }

    @Test
    void suggestionWithNoStockIsEmptyWithTheWholeQuantityShort() throws Exception {
        when(stockDao.selectStockLots(anyMap())).thenReturn(Collections.<PurchaseOutboundStockLotVO>emptyList());

        PurchaseOutboundLotSuggestionVO result = service.suggestLots(TENANT, 400L, 5L, new BigDecimal("5"), null);

        assertThat(result.getRows()).isEmpty();
        assertThat(result.getShortageQty()).isEqualByComparingTo("5");
        assertThat(result.getSuggestedQty()).isEqualByComparingTo("0");
    }

    @Test
    void suggestionForwardsExcludeOutboundIdToStockAndRequestQueries() throws Exception {
        when(stockDao.selectStockLots(anyMap())).thenReturn(Collections.<PurchaseOutboundStockLotVO>emptyList());

        service.suggestLots(TENANT, 400L, 5L, BigDecimal.ONE, 77L);

        ArgumentCaptor<Map<String, Object>> stock = mapCaptor();
        verify(stockDao).selectStockLots(stock.capture());
        assertThat(stock.getValue()).containsEntry("excludeOutboundId", 77L).containsEntry("materialId", 101L);
        ArgumentCaptor<Map<String, Object>> request = mapCaptor();
        verify(outboundDao).selectRequestRows(request.capture());
        assertThat(request.getValue()).containsEntry("excludeOutboundId", 77L);
    }

    @Test
    void suggestionRejectsBadInputMissingRowsAndClosedRequests() throws Exception {
        assertBadRequest(() -> service.suggestLots(TENANT, null, 5L, null, null));
        assertBadRequest(() -> service.suggestLots(TENANT, 400L, null, null, null));
        assertBadRequest(() -> service.suggestLots(TENANT, 400L, 5L, BigDecimal.ZERO, null));

        when(outboundDao.existsWarehouse(anyMap())).thenReturn(false);
        assertStatus(() -> service.suggestLots(TENANT, 400L, 5L, null, null), HttpStatus.NOT_FOUND);

        when(outboundDao.existsWarehouse(anyMap())).thenReturn(true);
        when(outboundDao.selectRequestRows(anyMap())).thenReturn(Collections.<PurchaseOutboundRequestRowVO>emptyList());
        assertStatus(() -> service.suggestLots(TENANT, 400L, 5L, null, null), HttpStatus.NOT_FOUND);

        when(outboundDao.selectRequestRows(anyMap())).thenReturn(Arrays.asList(requestRow("10", "0", "Y")));
        assertStatus(() -> service.suggestLots(TENANT, 400L, 5L, null, null), HttpStatus.CONFLICT);
    }

    private static PurchaseOutboundRequestRowVO requestRow(String requestQty, String otherQty, String closeAt) {
        PurchaseOutboundRequestRowVO row = new PurchaseOutboundRequestRowVO();
        row.setPurchaseOutboundRequestDetailId(400L);
        row.setMaterialId(101L);
        row.setRequestQty(new BigDecimal(requestQty));
        row.setOtherOutboundQty(new BigDecimal(otherQty));
        row.setCloseAt(closeAt);
        return row;
    }

    private static PurchaseOutboundStockLotVO lot(Long lotId, String location, String expire, String receipt,
            String stockQty) {
        PurchaseOutboundStockLotVO lot = new PurchaseOutboundStockLotVO();
        lot.setLotId(lotId);
        lot.setLotNo("L-" + lotId);
        lot.setLocationCode(location);
        lot.setExpireDt(expire == null ? null : LocalDate.parse(expire));
        lot.setReceiptDt(LocalDate.parse(receipt));
        lot.setStockQty(new BigDecimal(stockQty));
        return lot;
    }

    private static PurchaseOutboundStockLotVO lot(Long lotId, String expire, String manufacture, String receipt) {
        PurchaseOutboundStockLotVO lot = lot(lotId, "", expire, receipt, "1");
        lot.setManufactureDt(manufacture == null ? null : LocalDate.parse(manufacture));
        return lot;
    }

    private static java.util.List<Long> ids(List<PurchaseOutboundStockLotVO> lots) {
        java.util.List<Long> ids = new java.util.ArrayList<Long>();
        for (PurchaseOutboundStockLotVO lot : lots) {
            ids.add(lot.getLotId());
        }
        return ids;
    }

    private static void assertBadRequest(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertStatus(call, HttpStatus.BAD_REQUEST);
    }

    private static void assertStatus(org.assertj.core.api.ThrowableAssert.ThrowingCallable call, HttpStatus status) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(status));
    }

    @SuppressWarnings("unchecked")
    private static ArgumentCaptor<Map<String, Object>> mapCaptor() {
        return (ArgumentCaptor<Map<String, Object>>) (ArgumentCaptor<?>) ArgumentCaptor.forClass(Map.class);
    }
}
