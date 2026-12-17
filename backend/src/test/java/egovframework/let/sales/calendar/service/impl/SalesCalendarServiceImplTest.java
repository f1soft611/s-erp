package egovframework.let.sales.calendar.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.sales.calendar.domain.model.SalesCalendarAuthorVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarEventVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarIncomingOrderVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarItemStockVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarLinkedDeliveryVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarStockMovementVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarStockWarehouseVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarOrderLineDetailVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarPlanDetailVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarResultVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarSummaryVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarSearchVO;
import egovframework.let.sales.calendar.domain.repository.SalesCalendarDAO;

class SalesCalendarServiceImplTest {
    private static final Long TENANT = 71L;
    private static final String USER = "user01";

    private SalesCalendarDAO dao;
    private SalesCalendarServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        dao = mock(SalesCalendarDAO.class);
        when(dao.selectPlanEvents(any())).thenReturn(Collections.<SalesCalendarEventVO>emptyList());
        when(dao.selectOrderDueEvents(any())).thenReturn(Collections.<SalesCalendarEventVO>emptyList());
        // 오늘 = 2026-12-17
        service = new SalesCalendarServiceImpl(dao, Clock.fixed(Instant.parse("2026-12-17T03:00:00Z"), ZoneOffset.UTC));
    }

    private static SalesCalendarSearchVO search(String start, String end) {
        SalesCalendarSearchVO s = new SalesCalendarSearchVO();
        s.setStartDate(start);
        s.setEndDate(end);
        return s;
    }

    private static SalesCalendarEventVO plan(long id, String date, String qty, String shipped,
            int deliveries, int statemented, int closed) {
        SalesCalendarEventVO e = new SalesCalendarEventVO();
        e.setKind("PLAN");
        e.setEventId(id);
        e.setEventDate(date);
        e.setQty(new BigDecimal(qty));
        e.setShippedQty(new BigDecimal(shipped));
        e.setDeliveryCount(deliveries);
        e.setStatementedCount(statemented);
        e.setClosedCount(closed);
        e.setHasPlan(true);
        return e;
    }

    private static SalesCalendarEventVO orderDue(long id, String date, String qty, String shipped,
            boolean closed, boolean hasPlan) {
        SalesCalendarEventVO e = new SalesCalendarEventVO();
        e.setKind("ORDER_DUE");
        e.setEventId(id);
        e.setEventDate(date);
        e.setQty(new BigDecimal(qty));
        e.setShippedQty(new BigDecimal(shipped));
        e.setClosedOrCancelled(closed);
        e.setHasPlan(hasPlan);
        return e;
    }

    @Test
    void summaryAndLateFlagFollowStatusRules() throws Exception {
        when(dao.selectPlanEvents(any())).thenReturn(Arrays.asList(
                plan(3, "2026-12-18", "100", "100", 1, 0, 0),
                plan(1, "2026-12-16", "100", "0", 0, 0, 0),
                plan(2, "2026-12-17", "100", "60", 1, 0, 0)));

        SalesCalendarResultVO result = service.listEvents(TENANT, USER, search("2026-12-01", "2026-12-31"));

        assertThat(result.getEvents()).extracting("eventId").containsExactly(1L, 2L, 3L);
        assertThat(result.getEvents().get(0).isLate()).isTrue();
        assertThat(result.getEvents().get(1).getShipmentStatus()).isEqualTo("PARTIAL");
        assertThat(result.getEvents().get(1).isLate()).isFalse();
        assertThat(result.getSummary().getTotalPlans()).isEqualTo(3);
        assertThat(result.getSummary().getScheduledPlans()).isEqualTo(2);
        assertThat(result.getSummary().getCompletedPlans()).isEqualTo(1);
        assertThat(result.getSummary().getLatePlans()).isEqualTo(1);
    }

    @Test
    void statementAndClosingAreTriStateAndZeroDeliveriesIsNone() throws Exception {
        when(dao.selectPlanEvents(any())).thenReturn(Arrays.asList(
                plan(1, "2026-12-20", "100", "0", 0, 0, 0),
                plan(2, "2026-12-21", "100", "100", 3, 1, 3),
                plan(3, "2026-12-22", "100", "100", 3, 3, 0)));

        List<SalesCalendarEventVO> events = service.listEvents(TENANT, USER, search("2026-12-01", "2026-12-31")).getEvents();

        assertThat(events.get(0).getStatementStatus()).isEqualTo("NONE");
        assertThat(events.get(0).getClosingStatus()).isEqualTo("NONE");
        assertThat(events.get(1).getStatementStatus()).isEqualTo("PARTIAL");
        assertThat(events.get(1).getClosingStatus()).isEqualTo("ALL");
        assertThat(events.get(2).getStatementStatus()).isEqualTo("ALL");
        assertThat(events.get(2).getClosingStatus()).isEqualTo("NONE");
    }

    @Test
    void overShippedPlanHasZeroRemaining() throws Exception {
        when(dao.selectPlanEvents(any())).thenReturn(Collections.singletonList(
                plan(1, "2026-12-20", "100", "130", 1, 0, 0)));

        SalesCalendarEventVO event = service.listEvents(TENANT, USER, search("2026-12-01", "2026-12-31")).getEvents().get(0);

        assertThat(event.getRemainingQty()).isEqualByComparingTo("0");
        assertThat(event.getShipmentStatus()).isEqualTo("DONE");
    }

    @Test
    void statementFilterKeepsMatchingPlansAndSummaryFollowsFilter() throws Exception {
        when(dao.selectPlanEvents(any())).thenReturn(Arrays.asList(
                plan(1, "2026-12-20", "100", "100", 3, 1, 0),
                plan(2, "2026-12-21", "100", "100", 3, 3, 0)));
        SalesCalendarSearchVO s = search("2026-12-01", "2026-12-31");
        s.setStatementStatus("PARTIAL");

        SalesCalendarResultVO result = service.listEvents(TENANT, USER, s);

        assertThat(result.getEvents()).extracting("eventId").containsExactly(1L);
        assertThat(result.getSummary().getTotalPlans()).isEqualTo(1);
    }

    @Test
    void lateShipmentFilterKeepsOnlyLatePlans() throws Exception {
        when(dao.selectPlanEvents(any())).thenReturn(Arrays.asList(
                plan(1, "2026-12-10", "100", "0", 0, 0, 0),
                plan(2, "2026-12-20", "100", "0", 0, 0, 0)));
        SalesCalendarSearchVO s = search("2026-12-01", "2026-12-31");
        s.setShipmentStatus("LATE");

        assertThat(service.listEvents(TENANT, USER, s).getEvents()).extracting("eventId").containsExactly(1L);
    }

    @Test
    void orderDueOnlySkipsPlanQuery() throws Exception {
        SalesCalendarSearchVO s = search("2026-12-01", "2026-12-31");
        s.setInclude("ORDER_DUE");

        service.listEvents(TENANT, USER, s);

        verify(dao, never()).selectPlanEvents(any());
        verify(dao).selectOrderDueEvents(any());
    }

    @Test
    void orderDueLateRuleAndSummaryCountIgnoreStatusFilters() throws Exception {
        when(dao.selectPlanEvents(any())).thenReturn(Collections.<SalesCalendarEventVO>emptyList());
        when(dao.selectOrderDueEvents(any())).thenReturn(Arrays.asList(
                orderDue(10, "2026-12-16", "100", "60", false, true),
                orderDue(11, "2026-12-16", "100", "60", true, true),
                orderDue(12, "2026-12-16", "100", "100", false, true),
                orderDue(13, "2026-12-20", "100", "0", false, false)));
        SalesCalendarSearchVO s = search("2026-12-01", "2026-12-31");
        s.setShipmentStatus("DONE");

        SalesCalendarResultVO result = service.listEvents(TENANT, USER, s);

        // 계획이 있는 수주 라인(10~12)은 칩으로 나오지 않는다. 계획 없는 라인(13)은 '출하완료' 필터에 걸려 빠진다.
        assertThat(result.getEvents()).isEmpty();
        // 납기 지연 건수는 계획이 있든 없든 수주 라인 기준으로 센다.
        assertThat(result.getSummary().getLateOrderLines()).isEqualTo(1);
        assertThat(result.getSummary().getTotalPlans()).isEqualTo(0);
    }

    private static void orderOf(SalesCalendarEventVO plan, String dueDt, String orderQty, String shipped, boolean closed) {
        plan.setOrderDueDt(dueDt);
        plan.setOrderQty(new BigDecimal(orderQty));
        plan.setOrderShippedQty(new BigDecimal(shipped));
        plan.setOrderClosed(closed);
    }

    @Test
    void planChipCarriesOrderLateOfItsOrderLineEvenWhenTheDueDateIsOutsideThePeriod() throws Exception {
        // 납기 11/20(조회 기간 밖), 계획은 12/28로 미룸 → 계획 칩에 납기 지연이 실린다.
        SalesCalendarEventVO planOfLate = plan(1, "2026-12-28", "100", "60", 1, 0, 0);
        orderOf(planOfLate, "2026-11-20", "100", "60", false);
        SalesCalendarEventVO planOfOk = plan(2, "2026-12-29", "100", "0", 0, 0, 0);
        orderOf(planOfOk, "2026-12-30", "100", "0", false);
        SalesCalendarEventVO planOfClosed = plan(3, "2026-12-29", "100", "0", 0, 0, 0);
        orderOf(planOfClosed, "2026-11-20", "100", "0", true);
        when(dao.selectPlanEvents(any())).thenReturn(Arrays.asList(planOfLate, planOfOk, planOfClosed));
        when(dao.selectOrderDueEvents(any())).thenReturn(Collections.<SalesCalendarEventVO>emptyList());

        SalesCalendarResultVO result = service.listEvents(TENANT, USER, search("2026-12-01", "2026-12-31"));

        assertThat(result.getEvents()).hasSize(3);
        assertThat(result.getEvents().get(0).isOrderLate()).isTrue();
        assertThat(result.getEvents().get(1).isOrderLate()).isFalse();
        assertThat(result.getEvents().get(2).isOrderLate()).isFalse();
    }

    @Test
    void planlessLineStaysAsChipAndPlanLinesAreNotDuplicated() throws Exception {
        SalesCalendarEventVO withPlan = orderDue(10, "2026-12-16", "100", "60", false, true);
        SalesCalendarEventVO planless = orderDue(11, "2026-12-30", "100", "0", false, false);
        when(dao.selectPlanEvents(any())).thenReturn(Collections.<SalesCalendarEventVO>emptyList());
        when(dao.selectOrderDueEvents(any())).thenReturn(Arrays.asList(withPlan, planless));

        SalesCalendarResultVO result = service.listEvents(TENANT, USER, search("2026-12-01", "2026-12-31"));

        assertThat(result.getEvents()).hasSize(1);
        assertThat(result.getEvents().get(0).getEventId()).isEqualTo(11L);
        assertThat(result.getSummary().getLateOrderLines()).isEqualTo(1);
    }

    @Test
    void summaryCardsCountPlansAndOrderLinesIndependentlyAndTotalsStayConsistent() throws Exception {
        // 같은 수주 라인(5)이 계획일 지연과 납기 지연을 모두 가지면 두 카드에 각각 1로 잡힌다(겹침은 의도된 동작).
        SalesCalendarEventVO lateLine = orderDue(10, "2026-12-10", "100", "60", false, true);
        lateLine.setSalesOrderDetailId(5L);
        SalesCalendarEventVO latePlan = plan(1, "2026-12-12", "100", "60", 1, 0, 0);
        latePlan.setSalesOrderDetailId(5L);
        SalesCalendarEventVO donePlan = plan(2, "2026-12-11", "50", "50", 1, 0, 0);
        donePlan.setSalesOrderDetailId(5L);
        when(dao.selectPlanEvents(any())).thenReturn(Arrays.asList(latePlan, donePlan));
        when(dao.selectOrderDueEvents(any())).thenReturn(Arrays.asList(lateLine));

        SalesCalendarResultVO result = service.listEvents(TENANT, USER, search("2026-12-01", "2026-12-31"));

        SalesCalendarSummaryVO summary = result.getSummary();
        assertThat(summary.getLatePlans()).isEqualTo(1);
        assertThat(summary.getLateOrderLines()).isEqualTo(1);
        assertThat(summary.getScheduledPlans() + summary.getCompletedPlans()).isEqualTo(summary.getTotalPlans());
        assertThat(summary.getLatePlans()).isLessThanOrEqualTo(summary.getScheduledPlans());
        assertThat(result.getEvents()).hasSize(2);
    }

    @Test
    void statusFiltersApplyToPlanlessLinesToo() throws Exception {
        SalesCalendarEventVO planless = orderDue(13, "2026-12-30", "100", "0", false, false);
        SalesCalendarEventVO lateLine = orderDue(14, "2026-12-10", "100", "0", false, false);
        when(dao.selectPlanEvents(any())).thenReturn(Collections.<SalesCalendarEventVO>emptyList());
        when(dao.selectOrderDueEvents(any())).thenReturn(Arrays.asList(planless, lateLine));

        SalesCalendarSearchVO planned = search("2026-12-01", "2026-12-31");
        planned.setShipmentStatus("PLANNED");
        assertThat(service.listEvents(TENANT, USER, planned).getEvents()).hasSize(2);

        SalesCalendarSearchVO late = search("2026-12-01", "2026-12-31");
        late.setShipmentStatus("LATE");
        List<SalesCalendarEventVO> lateOnly = service.listEvents(TENANT, USER, late).getEvents();
        assertThat(lateOnly).hasSize(1);
        assertThat(lateOnly.get(0).getEventId()).isEqualTo(14L);

        SalesCalendarSearchVO statement = search("2026-12-01", "2026-12-31");
        statement.setStatementStatus("ALL");
        assertThat(service.listEvents(TENANT, USER, statement).getEvents()).isEmpty();
        SalesCalendarSearchVO none = search("2026-12-01", "2026-12-31");
        none.setClosingStatus("NONE");
        assertThat(service.listEvents(TENANT, USER, none).getEvents()).hasSize(2);
    }

    @Test
    void lateFilterAlsoKeepsPlanChipsWhoseOrderLineIsLate() throws Exception {
        SalesCalendarEventVO planOfLateLine = plan(1, "2026-12-28", "100", "0", 0, 0, 0);
        orderOf(planOfLateLine, "2026-11-20", "100", "0", false);
        SalesCalendarEventVO fine = plan(2, "2026-12-29", "100", "0", 0, 0, 0);
        orderOf(fine, "2026-12-30", "100", "0", false);
        when(dao.selectPlanEvents(any())).thenReturn(Arrays.asList(planOfLateLine, fine));
        when(dao.selectOrderDueEvents(any())).thenReturn(Collections.<SalesCalendarEventVO>emptyList());
        SalesCalendarSearchVO s = search("2026-12-01", "2026-12-31");
        s.setShipmentStatus("LATE");

        List<SalesCalendarEventVO> events = service.listEvents(TENANT, USER, s).getEvents();

        assertThat(events).hasSize(1);
        assertThat(events.get(0).getEventId()).isEqualTo(1L);
    }

    @Test
    void tenantComesFromPrincipalNotFromRequest() throws Exception {
        SalesCalendarSearchVO s = search("2026-12-01", "2026-12-31");
        s.setTenantId(999L);

        service.listEvents(TENANT, USER, s);

        ArgumentCaptor<SalesCalendarSearchVO> captor = ArgumentCaptor.forClass(SalesCalendarSearchVO.class);
        verify(dao).selectPlanEvents(captor.capture());
        assertThat(captor.getValue().getTenantId()).isEqualTo(71L);
    }

    @Test
    void textFiltersAreTrimmedAndBlankBecomesNull() throws Exception {
        SalesCalendarSearchVO s = search("2026-12-01", "2026-12-31");
        s.setCustomerKeyword("  에프원  ");
        s.setItemKeyword("   ");
        s.setKeyword("  통합  ");

        service.listEvents(TENANT, USER, s);

        ArgumentCaptor<SalesCalendarSearchVO> captor = ArgumentCaptor.forClass(SalesCalendarSearchVO.class);
        verify(dao).selectPlanEvents(captor.capture());
        assertThat(captor.getValue().getCustomerKeyword()).isEqualTo("에프원");
        assertThat(captor.getValue().getItemKeyword()).isNull();
        assertThat(captor.getValue().getKeyword()).isEqualTo("통합");
    }

    @Test
    void invalidPeriodsAreRejectedWith400() {
        assertBadRequest(search("2026-12-31", "2026-12-01"));
        assertBadRequest(search("2026-13-40", "2026-12-01"));
        assertBadRequest(search(null, "2026-12-01"));
        assertBadRequest(search("2026-09-29", "2026-12-31")); // 94일
    }

    @Test
    void exactly93DaysIsAllowed() throws Exception {
        service.listEvents(TENANT, USER, search("2026-09-30", "2026-12-31"));
        verify(dao).selectPlanEvents(any());
    }

    @Test
    void unknownIncludeTokenIsRejected() {
        SalesCalendarSearchVO s = search("2026-12-01", "2026-12-31");
        s.setInclude("PLAN,BOGUS");
        assertBadRequest(s);
    }

    @Test
    void missingPrincipalIsUnauthorized() {
        assertThatThrownBy(() -> service.listEvents(null, USER, search("2026-12-01", "2026-12-31")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    void planDetailIncludesLinkedDeliveriesAndComputedStatus() throws Exception {
        SalesCalendarEventVO event = plan(5, "2026-12-16", "100", "60", 1, 1, 0);
        when(dao.selectPlanEvent(anyMap())).thenReturn(event);
        SalesCalendarLinkedDeliveryVO delivery = new SalesCalendarLinkedDeliveryVO();
        delivery.setDeliveryNo("SD-1");
        when(dao.selectLinkedDeliveries(anyMap())).thenReturn(Collections.singletonList(delivery));

        SalesCalendarPlanDetailVO detail = service.getPlanDetail(TENANT, USER, 5L);

        assertThat(detail.getEvent().getShipmentStatus()).isEqualTo("PARTIAL");
        assertThat(detail.getEvent().isLate()).isTrue();
        assertThat(detail.getEvent().getStatementStatus()).isEqualTo("ALL");
        assertThat(detail.getDeliveries()).hasSize(1);
    }

    @Test
    void planDetailCarriesThePlanDocumentAuthor() throws Exception {
        SalesCalendarEventVO event = plan(5, "2026-12-16", "100", "60", 1, 1, 0);
        event.setSalesDeliveryPlanId(77L);
        when(dao.selectPlanEvent(anyMap())).thenReturn(event);
        SalesCalendarAuthorVO author = new SalesCalendarAuthorVO();
        author.setCreatedByName("관리자");
        when(dao.selectPlanAuthor(anyMap())).thenReturn(author);

        SalesCalendarPlanDetailVO detail = service.getPlanDetail(TENANT, USER, 5L);

        assertThat(detail.getAuthor().getCreatedByName()).isEqualTo("관리자");
        org.mockito.ArgumentCaptor<java.util.Map<String, Object>> captor = org.mockito.ArgumentCaptor.forClass(java.util.Map.class);
        verify(dao).selectPlanAuthor(captor.capture());
        assertThat(captor.getValue()).containsEntry("tenantId", TENANT).containsEntry("documentId", 77L);
    }

    @Test
    void orderLineDetailCarriesTheOrderDocumentAuthor() throws Exception {
        SalesCalendarEventVO event = orderDue(10, "2026-12-16", "100", "60", false, false);
        event.setSalesOrderId(33L);
        when(dao.selectOrderDueEvent(anyMap())).thenReturn(event);
        SalesCalendarAuthorVO author = new SalesCalendarAuthorVO();
        author.setCreatedByName("관리자");
        when(dao.selectOrderAuthor(anyMap())).thenReturn(author);

        SalesCalendarOrderLineDetailVO detail = service.getOrderLineDetail(TENANT, USER, 10L);

        assertThat(detail.getAuthor().getCreatedByName()).isEqualTo("관리자");
        org.mockito.ArgumentCaptor<java.util.Map<String, Object>> captor = org.mockito.ArgumentCaptor.forClass(java.util.Map.class);
        verify(dao).selectOrderAuthor(captor.capture());
        assertThat(captor.getValue()).containsEntry("documentId", 33L);
    }

    @Test
    void missingPlanDetailIs404() throws Exception {
        when(dao.selectPlanEvent(anyMap())).thenReturn(null);
        assertThatThrownBy(() -> service.getPlanDetail(TENANT, USER, 5L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void orderLineDetailListsLinkedPlansWithStatus() throws Exception {
        when(dao.selectOrderDueEvent(anyMap())).thenReturn(orderDue(10, "2026-12-16", "100", "60", false, true));
        when(dao.selectPlansOfOrderLine(anyMap())).thenReturn(Collections.singletonList(
                plan(5, "2026-12-16", "40", "0", 0, 0, 0)));

        SalesCalendarOrderLineDetailVO detail = service.getOrderLineDetail(TENANT, USER, 10L);

        assertThat(detail.getEvent().isLate()).isTrue();
        assertThat(detail.getPlans()).hasSize(1);
        assertThat(detail.getPlans().get(0).getShipmentStatus()).isEqualTo("PLANNED");
    }

    @Test
    void missingOrderLineDetailIs404() throws Exception {
        when(dao.selectOrderDueEvent(anyMap())).thenReturn(null);
        assertThatThrownBy(() -> service.getOrderLineDetail(TENANT, USER, 10L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    private static SalesCalendarStockWarehouseVO warehouse(String name, String qty) {
        SalesCalendarStockWarehouseVO w = new SalesCalendarStockWarehouseVO();
        w.setWarehouseName(name);
        w.setStockQty(new BigDecimal(qty));
        return w;
    }

    @Test
    void itemStockSumsWarehousesAndLoadsMovementsByLedgerType() throws Exception {
        when(dao.selectOnhandByWarehouse(anyMap())).thenReturn(Arrays.asList(warehouse("본사", "120.5"), warehouse("외주", "30")));
        SalesCalendarStockMovementVO receipt = new SalesCalendarStockMovementVO();
        receipt.setSourceNo("RC-1");
        SalesCalendarStockMovementVO delivery = new SalesCalendarStockMovementVO();
        delivery.setSourceNo("SD-1");
        when(dao.selectRecentMovements(anyMap())).thenAnswer(invocation -> {
            java.util.Map<String, Object> params = invocation.getArgument(0);
            return Collections.singletonList("PURCHASE_RECEIPT".equals(params.get("ioType")) ? receipt : delivery);
        });
        SalesCalendarIncomingOrderVO incoming = new SalesCalendarIncomingOrderVO();
        incoming.setOrderNo("PO-1");
        when(dao.selectIncomingOrders(anyMap())).thenReturn(Collections.singletonList(incoming));

        SalesCalendarItemStockVO stock = service.getItemStock(TENANT, USER, 9L);

        assertThat(stock.getMaterialId()).isEqualTo(9L);
        assertThat(stock.getOnhandQty()).isEqualByComparingTo("150.5");
        assertThat(stock.getWarehouses()).hasSize(2);
        assertThat(stock.getRecentReceipts().get(0).getSourceNo()).isEqualTo("RC-1");
        assertThat(stock.getRecentDeliveries().get(0).getSourceNo()).isEqualTo("SD-1");
        assertThat(stock.getIncoming().get(0).getOrderNo()).isEqualTo("PO-1");
        ArgumentCaptor<java.util.Map<String, Object>> captor = ArgumentCaptor.forClass(java.util.Map.class);
        verify(dao, org.mockito.Mockito.times(2)).selectRecentMovements(captor.capture());
        for (java.util.Map<String, Object> params : captor.getAllValues()) {
            assertThat(params.get("tenantId")).isEqualTo(TENANT);
            assertThat(params.get("materialId")).isEqualTo(9L);
            assertThat(params.get("limit")).isEqualTo(5);
        }
        assertThat(captor.getAllValues().get(0).get("ioSign")).isEqualTo(1);
        assertThat(captor.getAllValues().get(1).get("ioSign")).isEqualTo(-1);
    }

    @Test
    void itemStockWithNoStockIsZeroAndEmptyLists() throws Exception {
        SalesCalendarItemStockVO stock = service.getItemStock(TENANT, USER, 9L);
        assertThat(stock.getOnhandQty()).isEqualByComparingTo("0");
        assertThat(stock.getWarehouses()).isEmpty();
        assertThat(stock.getRecentReceipts()).isEmpty();
        assertThat(stock.getIncoming()).isEmpty();
    }

    @Test
    void itemStockRejectsBadMaterialIdAndMissingPrincipal() throws Exception {
        assertThatThrownBy(() -> service.getItemStock(TENANT, USER, 0L)).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        assertThatThrownBy(() -> service.getItemStock(TENANT, USER, null)).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        assertThatThrownBy(() -> service.getItemStock(null, USER, 9L)).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
        verify(dao, never()).selectOnhandByWarehouse(anyMap());
    }

    private void assertBadRequest(SalesCalendarSearchVO s) {
        assertThatThrownBy(() -> service.listEvents(TENANT, USER, s))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }
}
