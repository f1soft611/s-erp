package egovframework.let.sales.shipment.delivery.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO;
import egovframework.let.stock.ledger.domain.model.StockLedgerVO;
import egovframework.let.stock.ledger.domain.model.StockUnitKeyVO;
import egovframework.let.stock.ledger.service.StockLedgerService;
import egovframework.let.stock.lot.domain.model.StockLotVO;
import egovframework.let.stock.lot.service.StockLotService;

/** 납품 수불 기록기. 사양서 20261209_004 3.4절. */
class SalesDeliveryStockRecorderTest {

    private static final Long TENANT = 71L;
    private static final String USER = "user01";
    private static final LocalDate DAY = LocalDate.of(2026, 12, 9);

    private StockLedgerService ledger;
    private StockLotService lots;
    private SalesDeliveryStockRecorder recorder;

    @BeforeEach
    void setUp() {
        ledger = mock(StockLedgerService.class);
        lots = mock(StockLotService.class);
        recorder = new SalesDeliveryStockRecorder(ledger, lots);
    }

    @Test
    void sourceAndIoTypeAreSalesDelivery() {
        assertThat(SalesDeliveryStockRecorder.SOURCE_TYPE).isEqualTo("SALES_DELIVERY");
        assertThat(SalesDeliveryStockRecorder.IO_TYPE).isEqualTo("SALES_DELIVERY");
    }

    @Test
    void lockStockLocksOnhandWithTheDeliverySource() throws Exception {
        List<StockUnitKeyVO> planned = Collections.singletonList(new StockUnitKeyVO(30L, "A-1", 20L, 900L));
        recorder.lockStock(TENANT, 501L, planned);
        verify(ledger).lockOnhand(TENANT, "SALES_DELIVERY", 501L, planned);
    }

    @Test
    void recordOutboundPostsOneRowPerLotWithTheLotRowAsSourceDetail() throws Exception {
        recorder.recordOutbound(TENANT, USER, 501L, "SD-20261209-0001", DAY, 7001L, 20L, 30L, null, 900L,
                new BigDecimal("5"));

        verify(ledger).post(argThat(r -> "SALES_DELIVERY".equals(r.getIoType())
                && "SALES_DELIVERY".equals(r.getSourceType()) && Long.valueOf(501L).equals(r.getSourceId())
                && Long.valueOf(7001L).equals(r.getSourceDetailId()) && "SD-20261209-0001".equals(r.getSourceNo())
                && DAY.equals(r.getPostingDt()) && "".equals(r.getLocationCode())
                && Long.valueOf(900L).equals(r.getLotId()) && Long.valueOf(20L).equals(r.getMaterialId())
                && Long.valueOf(30L).equals(r.getWarehouseId()) && new BigDecimal("5").equals(r.getQty())
                && USER.equals(r.getActorId())));
    }

    @Test
    void reverseLotReversesEveryActiveRowOfTheLotRow() throws Exception {
        when(ledger.listActiveBySource(TENANT, "SALES_DELIVERY", 7001L))
                .thenReturn(Arrays.asList(active(300L), active(301L)));

        assertThat(recorder.reverseLot(TENANT, USER, 7001L)).isEqualTo(2);

        verify(ledger).reverse(TENANT, 300L, USER);
        verify(ledger).reverse(TENANT, 301L, USER);
    }

    @Test
    void reverseLotWithoutActiveRowsDoesNothing() throws Exception {
        when(ledger.listActiveBySource(TENANT, "SALES_DELIVERY", 7001L))
                .thenReturn(Collections.<StockLedgerVO>emptyList());

        assertThat(recorder.reverseLot(TENANT, USER, 7001L)).isZero();
        verify(ledger, never()).reverse(org.mockito.ArgumentMatchers.anyLong(),
                org.mockito.ArgumentMatchers.anyLong(), org.mockito.ArgumentMatchers.anyString());
    }

    @Test
    void hasEnoughComparesSummedRequestPerLotAndLocation() throws Exception {
        when(lots.listStockLots(TENANT, 20L, 30L, null, null, null))
                .thenReturn(Arrays.asList(stock(900L, "", "70"), stock(901L, "A-1", "240")));

        assertThat(recorder.hasEnough(TENANT, 20L, 30L,
                Arrays.asList(lot(900L, null, "70"), lot(901L, "A-1", "50")), null)).isTrue();
        assertThat(recorder.hasEnough(TENANT, 20L, 30L,
                Arrays.asList(lot(900L, "", "40"), lot(900L, "", "31")), null)).isFalse();
        assertThat(recorder.hasEnough(TENANT, 20L, 30L,
                Collections.singletonList(lot(901L, "", "1")), null)).as("다른 Location").isFalse();
        assertThat(recorder.hasEnough(TENANT, 20L, 30L,
                Collections.singletonList(lot(999L, "", "1")), null)).as("없는 LOT").isFalse();
    }

    @Test
    void hasEnoughExcludesTheDeliveryOwnOutboundWhenEditing() throws Exception {
        when(lots.listStockLots(TENANT, 20L, 30L, null, "SALES_DELIVERY", 501L))
                .thenReturn(Collections.singletonList(stock(900L, "", "10")));

        assertThat(recorder.hasEnough(TENANT, 20L, 30L,
                Collections.singletonList(lot(900L, "", "10")), 501L)).isTrue();
        verify(lots).listStockLots(TENANT, 20L, 30L, null, "SALES_DELIVERY", 501L);
    }

    private static StockLedgerVO active(long id) {
        StockLedgerVO row = new StockLedgerVO();
        row.setStockLedgerId(id);
        return row;
    }

    private static StockLotVO stock(long lotId, String location, String qty) {
        StockLotVO row = new StockLotVO();
        row.setLotId(lotId);
        row.setLocationCode(location);
        row.setAvailableQty(new BigDecimal(qty));
        return row;
    }

    private static SalesDeliveryLotRequestVO lot(long lotId, String location, String qty) {
        SalesDeliveryLotRequestVO row = new SalesDeliveryLotRequestVO();
        row.setLotId(lotId);
        row.setLocationCode(location);
        row.setQty(new BigDecimal(qty));
        return row;
    }
}
