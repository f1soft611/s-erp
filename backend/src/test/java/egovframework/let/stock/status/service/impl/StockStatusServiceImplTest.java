package egovframework.let.stock.status.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.stock.status.domain.model.StockLedgerResultVO;
import egovframework.let.stock.status.domain.model.StockLedgerRowVO;
import egovframework.let.stock.status.domain.model.StockStatusResultVO;
import egovframework.let.stock.status.domain.model.StockStatusRowVO;
import egovframework.let.stock.status.domain.model.StockStatusSearchVO;
import egovframework.let.stock.status.domain.repository.StockStatusDAO;

/** 재고현황 조회 조건 검증·소비기한 상태·이력 누적. 사양서 20261205_003 4·7절. */
class StockStatusServiceImplTest {

    private static final Long TENANT = 1L;

    private final StockStatusDAO dao = mock(StockStatusDAO.class);
    private StockStatusServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new StockStatusServiceImpl(dao);
        when(dao.existsWarehouse(anyMap())).thenReturn(true);
        when(dao.existsMaterial(anyMap())).thenReturn(true);
    }

    private StockStatusRowVO row(String qty, LocalDate expire) {
        StockStatusRowVO row = new StockStatusRowVO();
        row.setStockQty(new BigDecimal(qty));
        row.setExpireDt(expire);
        return row;
    }

    private StockLedgerRowVO ledger(long id, int sign, String qty) {
        StockLedgerRowVO row = new StockLedgerRowVO();
        row.setLedgerId(id);
        row.setIoType(sign > 0 ? "OPENING" : "PURCHASE_OUTBOUND");
        row.setIoSign(sign);
        row.setIoQty(new BigDecimal(qty));
        return row;
    }

    @Test
    void listStatusDefaultsToLotViewAndHidesZero() throws Exception {
        when(dao.selectStatusRows(anyMap())).thenReturn(new ArrayList<StockStatusRowVO>());

        service.listStatus(TENANT, new StockStatusSearchVO());

        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).selectStatusRows(captor.capture());
        assertThat(captor.getValue()).containsEntry("groupBy", "LOT").containsEntry("includeZero", Boolean.FALSE)
                .containsEntry("tenantId", TENANT);
    }

    @Test
    void listStatusSumsTotalAndMarksExpireStatus() throws Exception {
        LocalDate today = LocalDate.now();
        List<StockStatusRowVO> rows = Arrays.asList(
                row("10", today.minusDays(1)), row("5.5", today.plusDays(30)),
                row("1", today.plusDays(31)), row("3", null));
        when(dao.selectStatusRows(anyMap())).thenReturn(rows);

        StockStatusResultVO result = service.listStatus(TENANT, new StockStatusSearchVO());

        assertThat(result.getTotalQty()).isEqualByComparingTo("19.5");
        assertThat(rows.get(0).getExpireStatus()).isEqualTo("EXPIRED");
        assertThat(rows.get(1).getExpireStatus()).isEqualTo("NEAR");
        assertThat(rows.get(2).getExpireStatus()).isEqualTo("NORMAL");
        assertThat(rows.get(3).getExpireStatus()).isEqualTo("NONE");
    }

    @Test
    void listStatusPassesPeriodAndSumsCarryInOut() throws Exception {
        StockStatusRowVO a = row("12", null);
        a.setCarryQty(new BigDecimal("10"));
        a.setInQty(new BigDecimal("5"));
        a.setOutQty(new BigDecimal("3"));
        StockStatusRowVO b = row("4", null);
        b.setCarryQty(new BigDecimal("1"));
        b.setInQty(new BigDecimal("0"));
        b.setOutQty(new BigDecimal("1"));
        when(dao.selectStatusRows(anyMap())).thenReturn(Arrays.asList(a, b));
        StockStatusSearchVO search = new StockStatusSearchVO();
        search.setPeriodFrom("2026-12-01");
        search.setPeriodTo("2026-12-07");

        StockStatusResultVO result = service.listStatus(TENANT, search);

        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).selectStatusRows(captor.capture());
        assertThat(captor.getValue()).containsEntry("periodFrom", "2026-12-01")
                .containsEntry("periodTo", "2026-12-07").containsEntry("periodSpecified", Boolean.TRUE);
        assertThat(result.getTotalCarryQty()).isEqualByComparingTo("11");
        assertThat(result.getTotalInQty()).isEqualByComparingTo("5");
        assertThat(result.getTotalOutQty()).isEqualByComparingTo("4");
        assertThat(result.getTotalQty()).isEqualByComparingTo("16");
    }

    @Test
    void listStatusWithoutPeriodMarksNotSpecified() throws Exception {
        when(dao.selectStatusRows(anyMap())).thenReturn(new ArrayList<StockStatusRowVO>());

        service.listStatus(TENANT, new StockStatusSearchVO());

        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).selectStatusRows(captor.capture());
        assertThat(captor.getValue()).containsEntry("periodSpecified", Boolean.FALSE);
    }

    @Test
    void listStatusRejectsBadPeriod() {
        StockStatusSearchVO badFormat = new StockStatusSearchVO();
        badFormat.setPeriodFrom("2026-13-01");
        assertBadRequest(badFormat);

        StockStatusSearchVO reversed = new StockStatusSearchVO();
        reversed.setPeriodFrom("2026-12-10");
        reversed.setPeriodTo("2026-12-01");
        assertBadRequest(reversed);
    }

    @Test
    void expireStatusBoundaries() {
        LocalDate today = LocalDate.of(2026, 12, 5);
        assertThat(StockStatusServiceImpl.expireStatus(today, today, 30)).isEqualTo("NEAR");
        assertThat(StockStatusServiceImpl.expireStatus(today.minusDays(1), today, 30)).isEqualTo("EXPIRED");
        assertThat(StockStatusServiceImpl.expireStatus(today.plusDays(30), today, 30)).isEqualTo("NEAR");
        assertThat(StockStatusServiceImpl.expireStatus(today.plusDays(31), today, 30)).isEqualTo("NORMAL");
        assertThat(StockStatusServiceImpl.expireStatus(today.plusDays(1), today, 0)).isEqualTo("NORMAL");
        assertThat(StockStatusServiceImpl.expireStatus(today, today, 0)).isEqualTo("NEAR");
    }

    @Test
    void listStatusRejectsBadConditions() {
        StockStatusSearchVO badGroup = new StockStatusSearchVO();
        badGroup.setGroupBy("X");
        assertBadRequest(badGroup);

        StockStatusSearchVO badNear = new StockStatusSearchVO();
        badNear.setNearDays(-1);
        assertBadRequest(badNear);
        badNear.setNearDays(3651);
        assertBadRequest(badNear);

        StockStatusSearchVO badDate = new StockStatusSearchVO();
        badDate.setExpireFrom("2026-13-01");
        assertBadRequest(badDate);

        StockStatusSearchVO reversed = new StockStatusSearchVO();
        reversed.setExpireFrom("2026-12-10");
        reversed.setExpireTo("2026-12-01");
        assertBadRequest(reversed);

        StockStatusSearchVO longKeyword = new StockStatusSearchVO();
        longKeyword.setMaterialKeyword(String.join("", Collections.nCopies(101, "a")));
        assertBadRequest(longKeyword);
    }

    @Test
    void aggregateViewsIgnoreLocationCondition() throws Exception {
        when(dao.selectStatusRows(anyMap())).thenReturn(new ArrayList<StockStatusRowVO>());
        StockStatusSearchVO search = new StockStatusSearchVO();
        search.setGroupBy("item");
        search.setLocationCode("A-01");
        search.setIncludeZero(true);

        service.listStatus(TENANT, search);

        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).selectStatusRows(captor.capture());
        assertThat(captor.getValue()).containsEntry("groupBy", "ITEM").containsEntry("locationCode", null)
                .containsEntry("includeZero", Boolean.TRUE);
    }

    @Test
    void lotViewKeepsBlankLocationAsNoCondition() throws Exception {
        when(dao.selectStatusRows(anyMap())).thenReturn(new ArrayList<StockStatusRowVO>());
        StockStatusSearchVO search = new StockStatusSearchVO();
        search.setLocationCode("  ");

        service.listStatus(TENANT, search);

        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).selectStatusRows(captor.capture());
        assertThat(captor.getValue()).containsEntry("locationCode", null);
    }

    @Test
    void ledgerRunsFromOldestAndMarksTypeNames() throws Exception {
        when(dao.selectLedgerBalance(anyMap())).thenReturn(new BigDecimal("7"));
        // 최신순: 출고 -3, 기초 +10
        when(dao.selectLedgerRows(anyMap())).thenReturn(Arrays.asList(ledger(2, -1, "3"), ledger(1, 1, "10")));

        StockLedgerResultVO result = service.listLedger(TENANT, 1L, 2L, "", 3L);

        assertThat(result.isTruncated()).isFalse();
        assertThat(result.getBalanceQty()).isEqualByComparingTo("7");
        assertThat(result.getRows()).extracting(StockLedgerRowVO::getLedgerId).containsExactly(1L, 2L);
        assertThat(result.getRows().get(0).getRunningQty()).isEqualByComparingTo("10");
        assertThat(result.getRows().get(1).getRunningQty()).isEqualByComparingTo("7");
        assertThat(result.getRows().get(1).getSignedQty()).isEqualByComparingTo("-3");
        assertThat(result.getRows().get(0).getIoTypeName()).isEqualTo("기초재고");
        assertThat(result.getRows().get(1).getIoTypeName()).isEqualTo("구매출고");
    }

    @Test
    void ledgerTruncatesToLatest1000AndStartsRunningFromEarlierBalance() throws Exception {
        List<StockLedgerRowVO> latestFirst = new ArrayList<StockLedgerRowVO>();
        for (int i = 0; i < 1001; i++) {
            latestFirst.add(ledger(5000 - i, 1, "1"));
        }
        when(dao.selectLedgerBalance(anyMap())).thenReturn(new BigDecimal("1005"));
        when(dao.selectLedgerRows(anyMap())).thenReturn(latestFirst);

        StockLedgerResultVO result = service.listLedger(TENANT, 1L, 2L, null, null);

        assertThat(result.isTruncated()).isTrue();
        assertThat(result.getRows()).hasSize(1000);
        // 전체 1005 − 보이는 1000 = 5에서 시작해 첫 행 누적 6, 마지막 1005.
        assertThat(result.getRows().get(0).getRunningQty()).isEqualByComparingTo("6");
        assertThat(result.getRows().get(999).getRunningQty()).isEqualByComparingTo("1005");
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).selectLedgerRows(captor.capture());
        assertThat(captor.getValue()).containsEntry("limitRows", 1001);
    }

    @Test
    void ledgerValidatesParametersAndExistence() throws Exception {
        assertThatThrownBy(() -> service.listLedger(TENANT, 1L, null, null, null)).isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThatThrownBy(() -> service.listLedger(TENANT, null, 2L, "", 3L)).isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThatThrownBy(() -> service.listLedger(TENANT, 1L, 2L, null, 3L)).isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        when(dao.existsMaterial(anyMap())).thenReturn(false);
        assertThatThrownBy(() -> service.listLedger(TENANT, 1L, 2L, null, null)).isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void ledgerAggregateViewDropsLocationAndLotConditions() throws Exception {
        when(dao.selectLedgerBalance(anyMap())).thenReturn(null);
        when(dao.selectLedgerRows(anyMap())).thenReturn(new ArrayList<StockLedgerRowVO>());

        StockLedgerResultVO result = service.listLedger(TENANT, 1L, 2L, "A-01", null);

        assertThat(result.getBalanceQty()).isEqualByComparingTo("0");
        assertThat(result.getRows()).isEmpty();
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).selectLedgerRows(captor.capture());
        assertThat(captor.getValue()).containsEntry("locationCode", null).containsEntry("lotId", null);
    }

    @Test
    void ledgerWithoutWarehouseCoversAllWarehousesOfTheItem() throws Exception {
        when(dao.selectLedgerBalance(anyMap())).thenReturn(new BigDecimal("4"));
        when(dao.selectLedgerRows(anyMap())).thenReturn(new ArrayList<StockLedgerRowVO>());

        service.listLedger(TENANT, null, 2L, null, null);

        verify(dao, org.mockito.Mockito.never()).existsWarehouse(anyMap());
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).selectLedgerRows(captor.capture());
        assertThat(captor.getValue()).containsEntry("warehouseId", null).containsEntry("materialId", 2L);
    }

    /** 납품 출고(SALES_DELIVERY)는 재고현황·수불부에서 출고로 분류된다. 사양서 20261209_004 3.4절. */
    @Test
    void salesDeliveryIsClassifiedAsOutbound() throws Exception {
        assertThat(StockStatusServiceImpl.ioTypeName("SALES_DELIVERY")).isEqualTo("납품출고");
        String sql;
        try (java.io.InputStream in = getClass().getClassLoader().getResourceAsStream(
                "egovframework/mapper/let/stock/status/EgovStockStatus_SQL_postgresql.xml")) {
            assertThat(in).isNotNull();
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] buffer = new byte[4096];
            int read;
            while ((read = in.read(buffer)) > 0) {
                out.write(buffer, 0, read);
            }
            sql = new String(out.toByteArray(), java.nio.charset.StandardCharsets.UTF_8);
        }
        java.util.regex.Matcher outLists = java.util.regex.Pattern
                .compile("io_type IN \\(('PURCHASE_OUTBOUND'[^)]*)\\)").matcher(sql);
        int count = 0;
        while (outLists.find()) {
            assertThat(outLists.group(1)).contains("'SALES_DELIVERY'");
            count++;
        }
        assertThat(count).as("출고 집계 목록").isGreaterThanOrEqualTo(2);
    }

    @Test
    void requiresTenant() {
        assertThatThrownBy(() -> service.listStatus(null, new StockStatusSearchVO()))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    private void assertBadRequest(StockStatusSearchVO search) {
        assertThatThrownBy(() -> service.listStatus(TENANT, search)).isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @SuppressWarnings("unchecked")
    private ArgumentCaptor<Map<String, Object>> mapCaptor() {
        return ArgumentCaptor.forClass((Class<Map<String, Object>>) (Class<?>) Map.class);
    }
}
