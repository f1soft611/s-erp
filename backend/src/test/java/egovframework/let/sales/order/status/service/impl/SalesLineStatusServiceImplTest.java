package egovframework.let.sales.order.status.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import egovframework.let.sales.order.status.domain.model.SalesLineStatusFactVO;
import egovframework.let.sales.order.status.domain.repository.SalesLineStatusDAO;

class SalesLineStatusServiceImplTest {
    private SalesLineStatusDAO dao;
    private SalesLineStatusServiceImpl service;

    @BeforeEach
    void setUp() {
        dao = mock(SalesLineStatusDAO.class);
        service = new SalesLineStatusServiceImpl(dao);
    }

    private static SalesLineStatusFactVO fact(long order, long detail, String orderQty, String shipped,
            boolean plan, String statemented, String closed, String lineStatus, String header) {
        SalesLineStatusFactVO fact = new SalesLineStatusFactVO();
        fact.setSalesOrderId(order);
        fact.setSalesOrderDetailId(detail);
        fact.setOrderQty(new BigDecimal(orderQty));
        fact.setShippedQty(new BigDecimal(shipped));
        fact.setHasActivePlan(plan);
        fact.setStatementedQty(new BigDecimal(statemented));
        fact.setClosedQty(new BigDecimal(closed));
        fact.setLineStatus(lineStatus);
        fact.setHeaderStatus(header);
        return fact;
    }

    @Test
    void updatesOnlyChangedLinesAndDerivesHeader() throws Exception {
        when(dao.selectLineFacts(anyMap())).thenReturn(Arrays.asList(
                fact(1, 11, "10", "10", true, "10", "0", "대기", "수주등록"),
                fact(1, 12, "5", "2", true, "0", "0", "부분출하", "수주등록")));

        service.recalculate(71L, "u1", Arrays.asList(1L));

        ArgumentCaptor<Map<String, Object>> updates = mapCaptor();
        verify(dao, times(1)).updateLineStatus(updates.capture());
        assertThat(updates.getValue().get("salesOrderDetailId")).isEqualTo(11L);
        assertThat(updates.getValue().get("lineStatus")).isEqualTo("명세서발행");
        verify(dao, never()).updateHeaderStatus(anyMap());
    }

    @Test
    void movesHeaderToShippedWhenEveryLineIsDone() throws Exception {
        when(dao.selectLineFacts(anyMap())).thenReturn(Arrays.asList(
                fact(1, 11, "10", "10", true, "0", "0", "출하완료", "수주등록"),
                fact(1, 12, "5", "5", true, "5", "5", "명세서발행", "수주등록")));

        service.recalculate(71L, "u1", Arrays.asList(1L));

        ArgumentCaptor<Map<String, Object>> header = mapCaptor();
        verify(dao).updateHeaderStatus(header.capture());
        assertThat(header.getValue().get("salesOrderId")).isEqualTo(1L);
        assertThat(header.getValue().get("status")).isEqualTo("출하완료");
        assertThat(header.getValue().get("userId")).isEqualTo("u1");
        assertThat(header.getValue().get("tenantId")).isEqualTo(71L);
    }

    @Test
    void movesHeaderBackToRegisteredWhenALineRegresses() throws Exception {
        when(dao.selectLineFacts(anyMap())).thenReturn(Arrays.asList(
                fact(1, 11, "10", "0", true, "0", "0", "출하완료", "출하완료")));

        service.recalculate(71L, "u1", Arrays.asList(1L));

        ArgumentCaptor<Map<String, Object>> header = mapCaptor();
        verify(dao).updateHeaderStatus(header.capture());
        assertThat(header.getValue().get("status")).isEqualTo("수주등록");
    }

    @Test
    void neverTouchesProductionOrCancelledHeaders() throws Exception {
        when(dao.selectLineFacts(anyMap())).thenReturn(Arrays.asList(
                fact(1, 11, "10", "10", true, "0", "0", "대기", "생산중"),
                fact(2, 21, "10", "10", true, "0", "0", "출하완료", "취소")));

        service.recalculate(71L, "u1", Arrays.asList(1L, 2L));

        verify(dao, never()).updateHeaderStatus(anyMap());
    }

    @Test
    void locksDistinctOrdersInAscendingOrderBeforeReading() throws Exception {
        when(dao.selectLineFacts(anyMap())).thenReturn(Collections.<SalesLineStatusFactVO>emptyList());

        service.recalculate(71L, "u1", Arrays.asList(9L, 3L, 9L, 5L));

        ArgumentCaptor<Map<String, Object>> lock = mapCaptor();
        org.mockito.InOrder inOrder = org.mockito.Mockito.inOrder(dao);
        inOrder.verify(dao).lockOrders(lock.capture());
        inOrder.verify(dao).selectLineFacts(anyMap());
        assertThat(lock.getValue().get("salesOrderIds")).isEqualTo(Arrays.asList(3L, 5L, 9L));
        assertThat(lock.getValue().get("tenantId")).isEqualTo(71L);
    }

    @Test
    void ignoresEmptyOrNullInput() throws Exception {
        service.recalculate(71L, "u1", null);
        service.recalculate(71L, "u1", new ArrayList<Long>());
        service.recalculate(71L, "u1", Arrays.asList((Long) null));

        verifyNoInteractions(dao);
    }

    @SuppressWarnings("unchecked")
    private static ArgumentCaptor<Map<String, Object>> mapCaptor() {
        return ArgumentCaptor.forClass((Class<Map<String, Object>>) (Class<?>) Map.class);
    }
}
