package egovframework.let.stock.ledger.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import egovframework.let.stock.ledger.domain.model.StockUnitKeyVO;
import egovframework.let.stock.ledger.domain.repository.StockLedgerDAO;

/** 교착 방지: 현재고 행을 (창고, Location, 품목, LOT) 순으로 고정 정렬해 잠근다. 사양서 20261207_005. */
class StockLedgerLockOnhandTest {

    private StockLedgerDAO dao;
    private StockLedgerServiceImpl service;

    @BeforeEach
    void setUp() {
        dao = mock(StockLedgerDAO.class);
        service = new StockLedgerServiceImpl(dao);
    }

    @Test
    void locksRowsInFixedOrderRegardlessOfRequestOrder() throws Exception {
        List<StockUnitKeyVO> forward = Arrays.asList(key(1, "A", 5, 100), key(1, "A", 5, 200));
        List<StockUnitKeyVO> reverse = Arrays.asList(key(1, "A", 5, 200), key(1, "A", 5, 100));

        assertThat(lockOrder(forward)).containsExactly(100L, 200L);
        assertThat(lockOrder(reverse)).containsExactly(100L, 200L);
    }

    @Test
    void sortsByWarehouseThenLocationThenMaterialThenLot() throws Exception {
        List<StockUnitKeyVO> keys = Arrays.asList(key(2, "A", 1, 1), key(1, "B", 1, 1), key(1, "A", 2, 1),
                key(1, "A", 1, 2), key(1, "A", 1, 1));

        List<Long> lots = lockOrder(keys);

        // (1,A,1,1) (1,A,1,2) (1,A,2,1) (1,B,1,1) (2,A,1,1)
        assertThat(lots).containsExactly(1L, 2L, 1L, 1L, 1L);
    }

    @Test
    void mergesSourceDocumentKeysWithPlannedKeysAndDropsDuplicates() throws Exception {
        when(dao.selectOnhandKeysBySource(anyMap())).thenReturn(Arrays.asList(key(1, "A", 5, 300), key(1, "A", 5, 100)));

        service.lockOnhand(1L, "PURCHASE_OUTBOUND", 9L, Arrays.asList(key(1, "A", 5, 200), key(1, "A", 5, 100)));

        assertThat(capturedLots()).containsExactly(100L, 200L, 300L);
    }

    @Test
    void relocationKeyBorrowsTheLotOfItsSourceDetail() throws Exception {
        when(dao.selectOnhandKeysBySource(anyMap())).thenAnswer(inv -> {
            Map<?, ?> params = inv.getArgument(0);
            if (params.get("sourceDetailId") == null) {
                return Collections.singletonList(key(1, "A", 5, 100));
            }
            return Collections.singletonList(key(1, "A", 5, 100));
        });

        service.lockOnhand(1L, "PURCHASE_RECEIPT", 9L,
                Collections.singletonList(StockUnitKeyVO.relocation(77L, 2L, "B-01")));

        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao, org.mockito.Mockito.times(2)).lockOnhandRow(captor.capture());
        assertThat(captor.getAllValues().get(0).get("warehouseId")).isEqualTo(1L); // 기존 위치가 먼저
        assertThat(captor.getAllValues().get(1).get("warehouseId")).isEqualTo(2L);
        assertThat(captor.getAllValues().get(1).get("locationCode")).isEqualTo("B-01");
        assertThat(captor.getAllValues().get(1).get("lotId")).isEqualTo(100L);
    }

    @Test
    void nothingToLockDoesNotTouchTheDatabase() throws Exception {
        service.lockOnhand(1L, "PURCHASE_OUTBOUND", null, null);
        service.lockOnhand(null, "PURCHASE_OUTBOUND", 9L, null);

        verify(dao, never()).lockOnhandRow(anyMap());
    }

    private List<Long> lockOrder(List<StockUnitKeyVO> keys) throws Exception {
        org.mockito.Mockito.reset(dao);
        service.lockOnhand(1L, "PURCHASE_OUTBOUND", null, keys);
        return capturedLots();
    }

    private List<Long> capturedLots() throws Exception {
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao, org.mockito.Mockito.atLeastOnce()).lockOnhandRow(captor.capture());
        List<Long> lots = new ArrayList<Long>();
        for (Map<String, Object> params : captor.getAllValues()) {
            lots.add((Long) params.get("lotId"));
        }
        return lots;
    }

    @SuppressWarnings("unchecked")
    private static ArgumentCaptor<Map<String, Object>> mapCaptor() {
        return (ArgumentCaptor<Map<String, Object>>) (ArgumentCaptor<?>) ArgumentCaptor.forClass(Map.class);
    }

    private static StockUnitKeyVO key(long warehouse, String location, long material, long lot) {
        return new StockUnitKeyVO(warehouse, location, material, lot);
    }
}
