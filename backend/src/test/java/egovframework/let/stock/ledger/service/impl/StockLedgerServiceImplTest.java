package egovframework.let.stock.ledger.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.stock.ledger.domain.model.StockLedgerVO;
import egovframework.let.stock.ledger.domain.model.StockPostRequestVO;
import egovframework.let.stock.ledger.domain.repository.StockLedgerDAO;

/** 재고 반영 공통 서비스. 사양서 20261204_012 1절. */
class StockLedgerServiceImplTest {

    private static final Long TENANT = 1L;
    private static final LocalDate DAY = LocalDate.of(2026, 12, 4);

    private StockLedgerDAO dao;
    private StockLedgerServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        dao = mock(StockLedgerDAO.class);
        service = new StockLedgerServiceImpl(dao);
        when(dao.insertLedger(any())).thenReturn(500L);
        when(dao.subtractOnhand(anyMap())).thenReturn(1);
    }

    @Test
    void salesDeliveryDecreasesOnhandAndWritesANegativeLedgerRow() throws Exception {
        assertThat(StockLedgerServiceImpl.DECREASE_TYPES).contains("SALES_DELIVERY");

        StockLedgerVO saved = service.post(request("SALES_DELIVERY", "3"));

        assertThat(saved.getIoSign()).isEqualTo(-1);
        verify(dao).subtractOnhand(argThat(p -> new BigDecimal("3").equals(p.get("qty"))));
        verify(dao, never()).addOnhand(anyMap());
    }

    @Test
    void recordsTheQuantityFromTheBusinessScreenAsIsWithoutRounding() throws Exception {
        // 재고관리에는 소수점 정책이 없다(연계 값은 업무에서 계산된 그대로). 엔진은 반올림·자릿수 제한을 하지 않는다.
        StockLedgerVO saved = service.post(request("PURCHASE_RECEIPT", "0.123456"));

        assertThat(saved.getIoQty()).isEqualByComparingTo("0.123456");
        verify(dao).addOnhand(argThat(p -> new BigDecimal("0.123456").equals(p.get("qty"))));
        verify(dao).insertLedger(argThat(l -> new BigDecimal("0.123456").equals(l.getIoQty())));
    }

    @Test
    void receiptIncreasesOnhandAndWritesAPositiveLedgerRow() throws Exception {
        StockLedgerVO saved = service.post(request("PURCHASE_RECEIPT", "10"));

        assertThat(saved.getStockLedgerId()).isEqualTo(500L);
        assertThat(saved.getIoSign()).isEqualTo(1);
        assertThat(saved.getLocationCode()).isEqualTo("");
        verify(dao).addOnhand(argThat(p -> new BigDecimal("10").equals(p.get("qty")) && "".equals(p.get("locationCode"))
                && Long.valueOf(7L).equals(p.get("lotId")) && "user01".equals(p.get("actorId"))));
        verify(dao, never()).subtractOnhand(anyMap());
        verify(dao).insertLedger(argThat(l -> "PURCHASE_RECEIPT".equals(l.getIoType()) && l.getIoSign() == 1
                && l.getReverseLedgerId() == null && Long.valueOf(90L).equals(l.getSourceDetailId())));
    }

    @Test
    void outboundDecreasesOnhandAndWritesANegativeLedgerRow() throws Exception {
        StockLedgerVO saved = service.post(request("PURCHASE_OUTBOUND", "3"));

        assertThat(saved.getIoSign()).isEqualTo(-1);
        verify(dao).subtractOnhand(argThat(p -> new BigDecimal("3").equals(p.get("qty"))));
        verify(dao, never()).addOnhand(anyMap());
    }

    @Test
    void shortageIsRejectedBeforeAnyLedgerRowIsWritten() throws Exception {
        when(dao.subtractOnhand(anyMap())).thenReturn(0);

        assertStatus(() -> service.post(request("PURCHASE_OUTBOUND", "3")), HttpStatus.CONFLICT);
        verify(dao, never()).insertLedger(any());
    }

    @Test
    void invalidRequestsAreBadRequests() {
        assertStatus(() -> service.post(null), HttpStatus.BAD_REQUEST);
        assertStatus(() -> service.post(request("UNKNOWN", "1")), HttpStatus.BAD_REQUEST);
        assertStatus(() -> service.post(request("PURCHASE_RECEIPT", "0")), HttpStatus.BAD_REQUEST);
        StockPostRequestVO noLot = request("PURCHASE_RECEIPT", "1");
        noLot.setLotId(null);
        assertStatus(() -> service.post(noLot), HttpStatus.BAD_REQUEST);
        StockPostRequestVO noActor = request("PURCHASE_RECEIPT", "1");
        noActor.setActorId(" ");
        assertStatus(() -> service.post(noActor), HttpStatus.BAD_REQUEST);
    }

    @Test
    void reversingAReceiptDecreasesOnhandAndPointsBackToTheOriginal() throws Exception {
        when(dao.selectLedgerForUpdate(anyMap())).thenReturn(stored(300L, "PURCHASE_RECEIPT", 1, "10", null));
        when(dao.existsReversal(anyMap())).thenReturn(false);

        StockLedgerVO reversal = service.reverse(TENANT, 300L, "user02");

        assertThat(reversal.getIoSign()).isEqualTo(-1);
        assertThat(reversal.getReverseLedgerId()).isEqualTo(300L);
        assertThat(reversal.getPostingDt()).isEqualTo(DAY);
        assertThat(reversal.getCreatedBy()).isEqualTo("user02");
        InOrder order = inOrder(dao);
        order.verify(dao).subtractOnhand(argThat(p -> new BigDecimal("10").equals(p.get("qty"))));
        order.verify(dao).insertLedger(argThat(l -> l.getIoSign() == -1 && Long.valueOf(300L).equals(l.getReverseLedgerId())
                && "PURCHASE_RECEIPT".equals(l.getIoType()) && Long.valueOf(90L).equals(l.getSourceDetailId())));
    }

    @Test
    void reversingAnOutboundIncreasesOnhand() throws Exception {
        when(dao.selectLedgerForUpdate(anyMap())).thenReturn(stored(301L, "PURCHASE_OUTBOUND", -1, "4", null));

        StockLedgerVO reversal = service.reverse(TENANT, 301L, "user02");

        assertThat(reversal.getIoSign()).isEqualTo(1);
        verify(dao).addOnhand(anyMap());
    }

    @Test
    void reversalIsRejectedWhenStockWasAlreadyUsed() throws Exception {
        when(dao.selectLedgerForUpdate(anyMap())).thenReturn(stored(300L, "PURCHASE_RECEIPT", 1, "10", null));
        when(dao.subtractOnhand(anyMap())).thenReturn(0);

        assertStatus(() -> service.reverse(TENANT, 300L, "user02"), HttpStatus.CONFLICT);
        verify(dao, never()).insertLedger(any());
    }

    @Test
    void doubleReversalAndReversingAReversalAreConflicts() throws Exception {
        when(dao.selectLedgerForUpdate(anyMap())).thenReturn(stored(300L, "PURCHASE_RECEIPT", 1, "10", null));
        when(dao.existsReversal(anyMap())).thenReturn(true);
        assertStatus(() -> service.reverse(TENANT, 300L, "user02"), HttpStatus.CONFLICT);

        when(dao.selectLedgerForUpdate(anyMap())).thenReturn(stored(302L, "PURCHASE_RECEIPT", -1, "10", 300L));
        assertStatus(() -> service.reverse(TENANT, 302L, "user02"), HttpStatus.CONFLICT);

        when(dao.selectLedgerForUpdate(anyMap())).thenReturn(stored(300L, "PURCHASE_RECEIPT", 1, "10", null));
        when(dao.existsReversal(anyMap())).thenReturn(false);
        when(dao.insertLedger(any())).thenThrow(new DuplicateKeyException("uq_stock_ledger_reverse"));
        assertStatus(() -> service.reverse(TENANT, 300L, "user02"), HttpStatus.CONFLICT);
    }

    @Test
    void missingLedgerIsNotFound() throws Exception {
        when(dao.selectLedgerForUpdate(anyMap())).thenReturn(null);
        assertStatus(() -> service.reverse(TENANT, 999L, "user02"), HttpStatus.NOT_FOUND);
    }

    @Test
    void activeRowsAreLookedUpBySourceAndEmptyWhenNothingMatches() throws Exception {
        when(dao.selectActiveBySource(anyMap())).thenReturn(null);
        assertThat(service.listActiveBySource(TENANT, "PURCHASE_RECEIPT", 90L)).isEmpty();
        verify(dao).selectActiveBySource(argThat(p -> TENANT.equals(p.get("tenantId"))
                && "PURCHASE_RECEIPT".equals(p.get("sourceType")) && Long.valueOf(90L).equals(p.get("sourceDetailId"))));

        when(dao.selectActiveBySource(anyMap())).thenReturn(Collections.singletonList(stored(300L, "PURCHASE_RECEIPT", 1, "1", null)));
        assertThat(service.listActiveBySource(TENANT, "PURCHASE_RECEIPT", 90L)).hasSize(1);
        assertThat(service.listActiveBySource(TENANT, "PURCHASE_RECEIPT", null)).isEmpty();
    }

    private static StockPostRequestVO request(String type, String qty) {
        StockPostRequestVO request = new StockPostRequestVO();
        request.setTenantId(TENANT);
        request.setPostingDt(DAY);
        request.setIoType(type);
        request.setQty(new BigDecimal(qty));
        request.setWarehouseId(30L);
        request.setMaterialId(5L);
        request.setLotId(7L);
        request.setSourceType("PURCHASE_RECEIPT");
        request.setSourceId(80L);
        request.setSourceDetailId(90L);
        request.setSourceNo("MI-20261204-0001");
        request.setActorId("user01");
        return request;
    }

    @Test
    void postOnOrBeforeTheClosingDateIsRejectedWithoutTouchingStock() throws Exception {
        when(dao.selectClosedUntil(TENANT)).thenReturn(DAY);

        assertStatus(() -> service.post(request("PURCHASE_RECEIPT", "10")), HttpStatus.BAD_REQUEST);
        assertThatThrownBy(() -> service.post(request("PURCHASE_OUTBOUND", "1")))
                .hasMessageContaining("재고마감(2026-12-04)");

        verify(dao, never()).addOnhand(anyMap());
        verify(dao, never()).subtractOnhand(anyMap());
        verify(dao, never()).insertLedger(any());
    }

    @Test
    void postAfterTheClosingDateAndWithoutClosingAreAllowed() throws Exception {
        when(dao.selectClosedUntil(TENANT)).thenReturn(DAY.minusDays(1));
        assertThat(service.post(request("PURCHASE_RECEIPT", "10")).getStockLedgerId()).isEqualTo(500L);

        when(dao.selectClosedUntil(TENANT)).thenReturn(null);
        assertThat(service.post(request("PURCHASE_RECEIPT", "10")).getStockLedgerId()).isEqualTo(500L);
    }

    @Test
    void reverseOfADocumentInsideTheClosedPeriodIsRejectedUsingTheOriginalDate() throws Exception {
        when(dao.selectLedgerForUpdate(anyMap())).thenReturn(stored(300L, "PURCHASE_RECEIPT", 1, "10", null));
        when(dao.existsReversal(anyMap())).thenReturn(false);
        when(dao.selectClosedUntil(TENANT)).thenReturn(DAY.plusDays(3));

        assertStatus(() -> service.reverse(TENANT, 300L, "user02"), HttpStatus.BAD_REQUEST);

        verify(dao, never()).insertLedger(any());
        verify(dao, never()).subtractOnhand(anyMap());
    }

    private static StockLedgerVO stored(Long id, String type, int sign, String qty, Long reverseOf) {
        StockLedgerVO vo = new StockLedgerVO();
        vo.setStockLedgerId(id);
        vo.setTenantId(TENANT);
        vo.setPostingDt(DAY);
        vo.setIoType(type);
        vo.setIoSign(sign);
        vo.setIoQty(new BigDecimal(qty));
        vo.setWarehouseId(30L);
        vo.setLocationCode("");
        vo.setMaterialId(5L);
        vo.setLotId(7L);
        vo.setSourceType("PURCHASE_RECEIPT");
        vo.setSourceId(80L);
        vo.setSourceDetailId(90L);
        vo.setSourceNo("MI-20261204-0001");
        vo.setReverseLedgerId(reverseOf);
        return vo;
    }

    private static void assertStatus(ThrowingCall call, HttpStatus status) {
        assertThatThrownBy(call::run).isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatus()).isEqualTo(status));
    }

    private interface ThrowingCall {
        void run() throws Exception;
    }
}
