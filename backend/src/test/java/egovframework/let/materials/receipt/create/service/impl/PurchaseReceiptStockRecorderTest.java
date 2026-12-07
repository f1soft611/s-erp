package egovframework.let.materials.receipt.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;

import egovframework.let.materials.lot.service.MaterialLotService;
import egovframework.let.stock.ledger.domain.model.StockLedgerVO;
import egovframework.let.stock.ledger.service.StockLedgerService;

/** 입고와 LOT·재고 연결. 사양서 20261204_012 2절. */
class PurchaseReceiptStockRecorderTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";
    private static final LocalDate DAY = LocalDate.of(2026, 12, 4);

    private MaterialLotService lotService;
    private StockLedgerService ledgerService;
    private PurchaseReceiptStockRecorder recorder;

    @BeforeEach
    void setUp() {
        lotService = mock(MaterialLotService.class);
        ledgerService = mock(StockLedgerService.class);
        recorder = new PurchaseReceiptStockRecorder(lotService, ledgerService);
    }

    @Test
    void issueLotDelegatesWithTheReceiptDateAndUser() throws Exception {
        recorder.issueLot(TENANT, USER, 5L, DAY.minusDays(3), DAY.plusDays(30), DAY);
        verify(lotService).issueLot(TENANT, 5L, DAY.minusDays(3), DAY.plusDays(30), DAY, USER);
    }

    @Test
    void syncLotDatesDelegatesToTheLotService() throws Exception {
        recorder.syncLotDates(TENANT, USER, "R2026C70003", DAY.minusDays(3), DAY.plusDays(30));
        verify(lotService).syncManagedLotDates(TENANT, "R2026C70003", DAY.minusDays(3), DAY.plusDays(30), USER);
    }

    @Test
    void recordReceiptPostsAPurchaseReceiptWithTheSourceAndUnassignedLocation() throws Exception {
        recorder.recordReceipt(TENANT, USER, 80L, "MI-20261204-0001", DAY, 90L, 5L, 30L, "", new BigDecimal("10"), 7L);

        verify(ledgerService).post(argThat(r -> "PURCHASE_RECEIPT".equals(r.getIoType())
                && "PURCHASE_RECEIPT".equals(r.getSourceType()) && Long.valueOf(80L).equals(r.getSourceId())
                && Long.valueOf(90L).equals(r.getSourceDetailId()) && "MI-20261204-0001".equals(r.getSourceNo())
                && DAY.equals(r.getPostingDt()) && "".equals(r.getLocationCode()) && Long.valueOf(7L).equals(r.getLotId())
                && new BigDecimal("10").equals(r.getQty()) && USER.equals(r.getActorId())));
    }

    @Test
    void repostAddsTheNewValuesFirstThenReversesTheOldRowsKeepingTheLot() throws Exception {
        when(ledgerService.listActiveBySource(TENANT, "PURCHASE_RECEIPT", 90L))
                .thenReturn(Arrays.asList(active(300L, 7L), active(301L, 7L)));

        boolean reposted = recorder.repostDetail(TENANT, USER, 80L, "MI-20261204-0001", DAY.plusDays(1), 90L, 5L, 31L,
                "B-02", new BigDecimal("8"));

        assertThat(reposted).isTrue();
        InOrder order = inOrder(ledgerService);
        order.verify(ledgerService).post(argThat(r -> Long.valueOf(7L).equals(r.getLotId()) && Long.valueOf(31L).equals(r.getWarehouseId())
                && "B-02".equals(r.getLocationCode())
                && new BigDecimal("8").equals(r.getQty()) && DAY.plusDays(1).equals(r.getPostingDt())));
        order.verify(ledgerService).reverse(TENANT, 300L, USER);
        order.verify(ledgerService).reverse(TENANT, 301L, USER);
    }

    @Test
    void legacyRowsWithoutLedgerAreLeftAlone() throws Exception {
        when(ledgerService.listActiveBySource(TENANT, "PURCHASE_RECEIPT", 90L)).thenReturn(Collections.<StockLedgerVO>emptyList());

        assertThat(recorder.repostDetail(TENANT, USER, 80L, "MI-1", DAY, 90L, 5L, 30L, "", BigDecimal.ONE)).isFalse();
        assertThat(recorder.reverseDetail(TENANT, USER, 90L)).isZero();
        verify(ledgerService, never()).post(any());
        verify(ledgerService, never()).reverse(any(), any(), any());
    }

    @Test
    void reverseDetailReversesEveryActiveRow() throws Exception {
        when(ledgerService.listActiveBySource(TENANT, "PURCHASE_RECEIPT", 90L))
                .thenReturn(Arrays.asList(active(300L, 7L), active(301L, 7L)));

        assertThat(recorder.reverseDetail(TENANT, USER, 90L)).isEqualTo(2);
        verify(ledgerService).reverse(TENANT, 300L, USER);
        verify(ledgerService).reverse(TENANT, 301L, USER);
    }

    private static StockLedgerVO active(Long id, Long lotId) {
        StockLedgerVO vo = new StockLedgerVO();
        vo.setStockLedgerId(id);
        vo.setLotId(lotId);
        return vo;
    }
}
