package egovframework.let.materials.outbound.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.doThrow;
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
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.stock.ledger.domain.model.StockLedgerVO;
import egovframework.let.stock.ledger.service.StockLedgerService;

/** 출고와 재고 연결. 사양서 20261205_002 3절. */
class PurchaseOutboundStockRecorderTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";
    private static final LocalDate DAY = LocalDate.of(2026, 12, 5);

    private StockLedgerService ledgerService;
    private PurchaseOutboundStockRecorder recorder;

    @BeforeEach
    void setUp() {
        ledgerService = mock(StockLedgerService.class);
        recorder = new PurchaseOutboundStockRecorder(ledgerService);
    }

    @Test
    void recordOutboundPostsAPurchaseOutboundRowWithTheSource() throws Exception {
        recorder.recordOutbound(TENANT, USER, 80L, "MO-20261205-0001", DAY, 90L, 5L, 30L, null, 7L,
                new BigDecimal("10"));

        verify(ledgerService).post(argThat(r -> "PURCHASE_OUTBOUND".equals(r.getIoType())
                && "PURCHASE_OUTBOUND".equals(r.getSourceType()) && Long.valueOf(80L).equals(r.getSourceId())
                && Long.valueOf(90L).equals(r.getSourceDetailId()) && "MO-20261205-0001".equals(r.getSourceNo())
                && DAY.equals(r.getPostingDt()) && "".equals(r.getLocationCode())
                && Long.valueOf(7L).equals(r.getLotId()) && Long.valueOf(5L).equals(r.getMaterialId())
                && Long.valueOf(30L).equals(r.getWarehouseId()) && new BigDecimal("10").equals(r.getQty())
                && TENANT.equals(r.getTenantId()) && USER.equals(r.getActorId())));
    }

    @Test
    void insufficientStockFromTheLedgerServiceIsPropagated() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.CONFLICT, "재고가 부족하여 처리할 수 없습니다.")).when(ledgerService)
                .post(any());

        assertThatThrownBy(() -> recorder.recordOutbound(TENANT, USER, 80L, "MO-1", DAY, 90L, 5L, 30L, "A-01", 7L,
                BigDecimal.ONE)).isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void reverseDetailReversesEveryActiveRowAndCountsThem() throws Exception {
        when(ledgerService.listActiveBySource(TENANT, "PURCHASE_OUTBOUND", 90L))
                .thenReturn(Arrays.asList(active(300L), active(301L)));

        assertThat(recorder.reverseDetail(TENANT, USER, 90L)).isEqualTo(2);
        verify(ledgerService).reverse(TENANT, 300L, USER);
        verify(ledgerService).reverse(TENANT, 301L, USER);
    }

    @Test
    void rowsWithoutActiveLedgerAreLeftAlone() throws Exception {
        when(ledgerService.listActiveBySource(TENANT, "PURCHASE_OUTBOUND", 90L))
                .thenReturn(Collections.<StockLedgerVO>emptyList());

        assertThat(recorder.reverseDetail(TENANT, USER, 90L)).isZero();
        verify(ledgerService, never()).reverse(any(), any(), any());
        verify(ledgerService, never()).post(any());
    }

    private static StockLedgerVO active(Long id) {
        StockLedgerVO vo = new StockLedgerVO();
        vo.setStockLedgerId(id);
        return vo;
    }
}
