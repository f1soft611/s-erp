package egovframework.let.materials.calendar.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.materials.calendar.domain.model.PurchaseCalendarEventVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarItemStockVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarResultVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSearchVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarStockWarehouseVO;
import egovframework.let.materials.calendar.domain.repository.PurchaseCalendarDAO;

class PurchaseCalendarServiceImplTest {
    private PurchaseCalendarDAO dao;
    private PurchaseCalendarServiceImpl service;

    @BeforeEach
    void setUp() {
        dao = mock(PurchaseCalendarDAO.class);
        Clock fixedClock = Clock.fixed(Instant.parse("2026-12-18T03:00:00Z"), ZoneOffset.UTC);
        service = new PurchaseCalendarServiceImpl(dao, fixedClock);
    }

    private PurchaseCalendarEventVO rawEvent(String eventDate, BigDecimal orderQty, BigDecimal arrivedQty,
            String inspectAt, BigDecimal passQty, BigDecimal failQty, BigDecimal receivedQty,
            int receiptCount, int closedCount) {
        PurchaseCalendarEventVO event = new PurchaseCalendarEventVO();
        event.setPurchaseOrderDetailId(1L);
        event.setEventDate(eventDate);
        event.setOrderQty(orderQty);
        event.setArrivedQty(arrivedQty);
        event.setInspectAt(inspectAt);
        event.setInspectPassQty(passQty);
        event.setInspectFailQty(failQty);
        event.setReceivedQty(receivedQty);
        event.setReceiptCount(receiptCount);
        event.setClosedCount(closedCount);
        return event;
    }

    @Test
    void 테넌트는_요청값이_아니라_로그인_사용자에서만_정한다() throws Exception {
        PurchaseCalendarSearchVO search = new PurchaseCalendarSearchVO();
        search.setTenantId(999L);
        search.setStartDate("2026-12-01");
        search.setEndDate("2026-12-31");
        when(dao.selectEvents(any())).thenReturn(new ArrayList<>());

        service.listEvents(71L, search);

        ArgumentCaptor<PurchaseCalendarSearchVO> captor = ArgumentCaptor.forClass(PurchaseCalendarSearchVO.class);
        verify(dao).selectEvents(captor.capture());
        assertThat(captor.getValue().getTenantId()).isEqualTo(71L);
    }

    @Test
    void 조회기간이_93일을_넘으면_400() {
        PurchaseCalendarSearchVO search = new PurchaseCalendarSearchVO();
        search.setStartDate("2026-01-01");
        search.setEndDate("2026-12-31");

        assertThatThrownBy(() -> service.listEvents(1L, search))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus().value()).isEqualTo(400));
    }

    @Test
    void 무검사_라인은_가입고_부분이면_검사도_부분으로_본다() throws Exception {
        PurchaseCalendarEventVO raw = rawEvent("2026-12-20", new BigDecimal("100"), new BigDecimal("40"),
                "N", BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, 0, 0);
        when(dao.selectEvents(any())).thenReturn(Collections.singletonList(raw));
        PurchaseCalendarSearchVO search = new PurchaseCalendarSearchVO();
        search.setStartDate("2026-12-01");
        search.setEndDate("2026-12-31");

        PurchaseCalendarResultVO result = service.listEvents(1L, search);

        PurchaseCalendarEventVO event = result.getEvents().get(0);
        assertThat(event.getArrivalStatus()).isEqualTo("PARTIAL");
        assertThat(event.getInspectionStatus()).isEqualTo("PARTIAL");
    }

    @Test
    void 요약카드_집계가_상태별_건수와_일치한다() throws Exception {
        PurchaseCalendarEventVO received = rawEvent("2026-12-10", new BigDecimal("10"), new BigDecimal("10"),
                "N", BigDecimal.ZERO, BigDecimal.ZERO, new BigDecimal("10"), 1, 0);
        PurchaseCalendarEventVO late = rawEvent("2026-12-01", new BigDecimal("10"), BigDecimal.ZERO,
                "N", BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, 0, 0);
        List<PurchaseCalendarEventVO> raws = new ArrayList<>();
        raws.add(received);
        raws.add(late);
        when(dao.selectEvents(any())).thenReturn(raws);
        PurchaseCalendarSearchVO search = new PurchaseCalendarSearchVO();
        search.setStartDate("2026-12-01");
        search.setEndDate("2026-12-31");

        PurchaseCalendarResultVO result = service.listEvents(1L, search);

        assertThat(result.getSummary().getTotalOrders()).isEqualTo(2);
        assertThat(result.getSummary().getReceivedCount()).isEqualTo(1);
        assertThat(result.getSummary().getLateCount()).isEqualTo(1);
        assertThat(result.getSummary().getClosingWaitingCount()).isEqualTo(1);
    }

    @Test
    void 무검사_라인은_검사대기_집계와_필터에서_제외된다() throws Exception {
        PurchaseCalendarEventVO raw = rawEvent("2026-12-20", new BigDecimal("100"), new BigDecimal("40"),
                "N", BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, 0, 0);
        when(dao.selectEvents(any())).thenReturn(Collections.singletonList(raw));

        PurchaseCalendarSearchVO summarySearch = new PurchaseCalendarSearchVO();
        summarySearch.setStartDate("2026-12-01");
        summarySearch.setEndDate("2026-12-31");
        PurchaseCalendarResultVO summaryResult = service.listEvents(1L, summarySearch);
        assertThat(summaryResult.getSummary().getInspectWaitingCount()).isEqualTo(0);

        PurchaseCalendarSearchVO filterSearch = new PurchaseCalendarSearchVO();
        filterSearch.setStartDate("2026-12-01");
        filterSearch.setEndDate("2026-12-31");
        filterSearch.setProgressFilter("INSPECT_WAITING");
        PurchaseCalendarResultVO filterResult = service.listEvents(1L, filterSearch);
        assertThat(filterResult.getEvents()).isEmpty();
    }

    @Test
    void 존재하지_않는_발주상세_상세조회는_404() throws Exception {
        when(dao.selectEvent(anyMap())).thenReturn(null);

        assertThatThrownBy(() -> service.getOrderLineDetail(1L, 999L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus().value()).isEqualTo(404));
    }

    @Test
    void 품목재고는_창고별_재고합계를_현재고로_쓴다() throws Exception {
        PurchaseCalendarStockWarehouseVO w1 = new PurchaseCalendarStockWarehouseVO();
        w1.setWarehouseName("1창고");
        w1.setStockQty(new BigDecimal("200"));
        PurchaseCalendarStockWarehouseVO w2 = new PurchaseCalendarStockWarehouseVO();
        w2.setWarehouseName("2창고");
        w2.setStockQty(new BigDecimal("120"));
        when(dao.selectOnhandByWarehouse(anyMap())).thenReturn(java.util.Arrays.asList(w1, w2));
        when(dao.selectRecentMovements(anyMap())).thenReturn(new ArrayList<>());
        when(dao.selectIncomingOrders(anyMap())).thenReturn(new ArrayList<>());

        PurchaseCalendarItemStockVO stock = service.getItemStock(1L, 5L);

        assertThat(stock.getOnhandQty()).isEqualByComparingTo(new BigDecimal("320"));
        ArgumentCaptor<Map> captor = ArgumentCaptor.forClass(Map.class);
        verify(dao, org.mockito.Mockito.times(2)).selectRecentMovements(captor.capture());
        assertThat(captor.getAllValues().get(0).get("ioType")).isEqualTo("PURCHASE_RECEIPT");
        assertThat(captor.getAllValues().get(1).get("ioType")).isEqualTo("PURCHASE_OUTBOUND");
    }
}
