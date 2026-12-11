package egovframework.let.stock.lot.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.stock.lot.domain.model.StockAllocationVO;
import egovframework.let.stock.lot.domain.model.StockLotSuggestionVO;
import egovframework.let.stock.lot.domain.model.StockLotVO;
import egovframework.let.stock.lot.domain.repository.StockLotDAO;

/** 범용 재고 LOT 조회·FEFO 제안. 사양서 20261209_004 3.1절. */
class StockLotServiceImplTest {

    private static final Long TENANT = 1L;

    private StockLotDAO dao;
    private StockLotServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        dao = mock(StockLotDAO.class);
        service = new StockLotServiceImpl(dao);
        when(dao.selectSourceOutboundQty(anyMap())).thenReturn(Collections.<StockLotVO>emptyList());
    }

    @Test
    void listStockLots_ordersByExpireThenReceipt() throws Exception {
        when(dao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(5L, "", null, "2026-01-01", "1"),
                lot(4L, "", "2027-03-01", "2026-02-01", "1"),
                lot(3L, "", "2027-01-01", "2026-03-01", "1"),
                lot(2L, "", "2027-01-01", "2026-01-01", "1"),
                lot(1L, "", "2027-01-01", "2026-01-01", "1")));

        List<StockLotVO> lots = service.listStockLots(TENANT, 101L, 5L, null, null, null);

        assertThat(ids(lots)).containsExactly(1L, 2L, 3L, 4L, 5L);
    }

    @Test
    void listStockLots_passesTenantIdToTheDao() throws Exception {
        when(dao.selectStockLots(anyMap())).thenReturn(Collections.<StockLotVO>emptyList());

        service.listStockLots(TENANT, 101L, 5L, null, null, null);

        verify(dao).selectStockLots(org.mockito.ArgumentMatchers.argThat(
                params -> TENANT.equals(params.get("tenantId"))));
    }

    @Test
    void listStockLots_dropsZeroQtyRows() throws Exception {
        when(dao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(1L, "", "2027-01-01", "2026-01-01", "0"),
                lot(2L, "", "2027-02-01", "2026-01-01", "3")));

        assertThat(ids(service.listStockLots(TENANT, 101L, 5L, null, null, null))).containsExactly(2L);
    }

    @Test
    void listStockLots_addsBackExcludedSourceQty() throws Exception {
        when(dao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(1L, "A", "2027-01-01", "2026-01-01", "0"),
                lot(2L, "A", "2027-02-01", "2026-01-01", "5")));
        when(dao.selectSourceOutboundQty(anyMap())).thenReturn(Arrays.asList(
                lot(1L, "A", null, null, "30"),
                lot(2L, "A", null, null, "10"),
                lot(2L, "B", null, null, "99")));

        List<StockLotVO> lots = service.listStockLots(TENANT, 101L, 5L, null, "SALES_DELIVERY", 77L);

        assertThat(ids(lots)).containsExactly(1L, 2L);
        assertThat(lots.get(0).getAvailableQty()).isEqualByComparingTo("30");
        assertThat(lots.get(1).getAvailableQty()).isEqualByComparingTo("15");
    }

    @Test
    void listStockLots_skipsAddBackWithoutSource() throws Exception {
        when(dao.selectStockLots(anyMap())).thenReturn(Collections.<StockLotVO>emptyList());

        service.listStockLots(TENANT, 101L, 5L, null, null, null);

        verify(dao, never()).selectSourceOutboundQty(anyMap());
    }

    @Test
    void suggestLots_fillsFefoAndReportsShortage() throws Exception {
        when(dao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(2L, "", "2027-02-01", "2026-01-01", "240"),
                lot(1L, "", "2027-01-01", "2026-01-01", "70")));

        StockLotSuggestionVO full = service.suggestLots(TENANT, 101L, 5L, new BigDecimal("120"), null, null);
        assertThat(full.getAllocations()).hasSize(2);
        assertThat(full.getAllocations().get(0).getLotId()).isEqualTo(1L);
        assertThat(full.getAllocations().get(0).getQty()).isEqualByComparingTo("70");
        assertThat(full.getAllocations().get(1).getLotId()).isEqualTo(2L);
        assertThat(full.getAllocations().get(1).getQty()).isEqualByComparingTo("50");
        assertThat(full.getShortageQty()).isEqualByComparingTo("0");

        StockLotSuggestionVO part = service.suggestLots(TENANT, 101L, 5L, new BigDecimal("400"), null, null);
        List<StockAllocationVO> rows = part.getAllocations();
        assertThat(rows.get(0).getQty()).isEqualByComparingTo("70");
        assertThat(rows.get(1).getQty()).isEqualByComparingTo("240");
        assertThat(part.getShortageQty()).isEqualByComparingTo("90");
    }

    @Test
    void suggestLots_rejectsNonPositiveQtyAndMissingKeys() {
        assertThatThrownBy(() -> service.suggestLots(TENANT, 101L, 5L, BigDecimal.ZERO, null, null))
                .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.suggestLots(TENANT, null, 5L, BigDecimal.ONE, null, null))
                .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.listStockLots(null, 101L, 5L, null, null, null))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void suggestLots_roundsDownToQtyScale_andCarries() throws Exception {
        when(dao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(1L, "", "2027-01-01", "2026-01-01", "1.5"),
                lot(2L, "", "2027-02-01", "2026-01-01", "2.7")));

        StockLotSuggestionVO three = service.suggestLots(TENANT, 101L, 5L, new BigDecimal("3"), null, null, 0);
        assertThat(qtys(three)).containsExactly("1", "2");
        assertThat(three.getShortageQty()).isEqualByComparingTo("0");

        StockLotSuggestionVO four = service.suggestLots(TENANT, 101L, 5L, new BigDecimal("4"), null, null, 0);
        assertThat(qtys(four)).containsExactly("1", "2");
        assertThat(four.getShortageQty()).isEqualByComparingTo("1");
    }

    @Test
    void suggestLots_qtyScale_carriesRemainderToNextLot() throws Exception {
        when(dao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(1L, "", "2027-01-01", "2026-01-01", "10.125"),
                lot(2L, "", "2027-02-01", "2026-01-01", "5.000")));

        StockLotSuggestionVO result = service.suggestLots(TENANT, 101L, 5L, new BigDecimal("12.5"), null, null, 2);

        assertThat(qtys(result)).containsExactly("10.12", "2.38");
        assertThat(result.getShortageQty()).isEqualByComparingTo("0");
    }

    @Test
    void suggestLots_qtyScale_skipsLotsBelowOneUnit() throws Exception {
        when(dao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(1L, "", "2027-01-01", "2026-01-01", "0.4"),
                lot(2L, "", "2027-02-01", "2026-01-01", "0.4"),
                lot(3L, "", "2027-03-01", "2026-01-01", "0.4")));

        StockLotSuggestionVO result = service.suggestLots(TENANT, 101L, 5L, new BigDecimal("1"), null, null, 0);

        assertThat(result.getAllocations()).isEmpty();
        assertThat(result.getShortageQty()).isEqualByComparingTo("1");
    }

    @Test
    void suggestLots_qtyScaleNull_unchanged() throws Exception {
        when(dao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(1L, "", "2027-01-01", "2026-01-01", "1.5"),
                lot(2L, "", "2027-02-01", "2026-01-01", "2.7")));

        StockLotSuggestionVO withNull = service.suggestLots(TENANT, 101L, 5L, new BigDecimal("3"), null, null, null);
        assertThat(qtys(withNull)).containsExactly("1.5", "1.5");
        assertThat(withNull.getShortageQty()).isEqualByComparingTo("0");

        StockLotSuggestionVO legacy = service.suggestLots(TENANT, 101L, 5L, new BigDecimal("3"), null, null);
        assertThat(qtys(legacy)).containsExactly("1.5", "1.5");
    }

    @Test
    void suggestLots_qtyScaleOutOfRange_400() throws Exception {
        assertThatThrownBy(() -> service.suggestLots(TENANT, 101L, 5L, BigDecimal.ONE, null, null, -1))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("수량 소수 자릿수는 0~6이어야 합니다.");
        assertThatThrownBy(() -> service.suggestLots(TENANT, 101L, 5L, BigDecimal.ONE, null, null, 7))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("수량 소수 자릿수는 0~6이어야 합니다.");
        verify(dao, never()).selectStockLots(anyMap());
    }

    @Test
    void suggestLots_qtyMoreDecimalsThanScale_400() throws Exception {
        assertThatThrownBy(() -> service.suggestLots(TENANT, 101L, 5L, new BigDecimal("1.25"), null, null, 1))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("수량의 소수 자릿수가 허용 범위를 넘습니다.");
        verify(dao, never()).selectStockLots(anyMap());

        when(dao.selectStockLots(anyMap())).thenReturn(Arrays.asList(
                lot(1L, "", "2027-01-01", "2026-01-01", "5")));
        StockLotSuggestionVO trailingZeros = service.suggestLots(TENANT, 101L, 5L, new BigDecimal("2.00"), null,
                null, 0);
        assertThat(qtys(trailingZeros)).containsExactly("2");
    }

    @Test
    void listStockLots_requiresBothExcludeSourceFieldsTogether() {
        assertThatThrownBy(() -> service.listStockLots(TENANT, 101L, 5L, null, "SALES_DELIVERY", null))
                .isInstanceOf(ResponseStatusException.class);
    }

    private static List<Long> ids(List<StockLotVO> lots) {
        List<Long> ids = new ArrayList<Long>();
        for (StockLotVO lot : lots) {
            ids.add(lot.getLotId());
        }
        return ids;
    }

    private static List<String> qtys(StockLotSuggestionVO suggestion) {
        List<String> qtys = new ArrayList<String>();
        for (StockAllocationVO row : suggestion.getAllocations()) {
            qtys.add(row.getQty().stripTrailingZeros().toPlainString());
        }
        return qtys;
    }

    private static StockLotVO lot(Long lotId, String location, String expire, String receipt, String qty) {
        StockLotVO vo = new StockLotVO();
        vo.setLotId(lotId);
        vo.setLotNo("L" + lotId);
        vo.setLocationCode(location);
        vo.setAvailableQty(new BigDecimal(qty));
        vo.setExpireDt(expire == null ? null : LocalDate.parse(expire));
        vo.setReceiptDt(receipt == null ? null : LocalDate.parse(receipt));
        return vo;
    }
}
