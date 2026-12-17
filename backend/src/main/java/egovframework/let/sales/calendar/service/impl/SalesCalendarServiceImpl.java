package egovframework.let.sales.calendar.service.impl;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.sales.calendar.domain.model.SalesCalendarEventVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarItemStockVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarOrderLineDetailVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarPlanDetailVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarResultVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarSearchVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarStockWarehouseVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarSummaryVO;
import egovframework.let.sales.calendar.domain.repository.SalesCalendarDAO;
import egovframework.let.sales.calendar.service.SalesCalendarService;

@Service("salesCalendarService")
public class SalesCalendarServiceImpl implements SalesCalendarService {
    static final int MAX_PERIOD_DAYS = 93;
    private static final int RECENT_MOVEMENT_LIMIT = 5;
    private static final String KIND_PLAN = "PLAN";
    private static final String KIND_ORDER_DUE = "ORDER_DUE";
    private static final Pattern DATE_FORMAT = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");
    private static final Set<String> SHIPMENT_FILTERS = new HashSet<String>(
            Arrays.asList("PLANNED", "PARTIAL", "DONE", "LATE"));
    private static final Set<String> TRI_FILTERS = new HashSet<String>(Arrays.asList("NONE", "PARTIAL", "ALL"));

    private final SalesCalendarDAO dao;
    private final Clock clock;

    @Autowired
    public SalesCalendarServiceImpl(SalesCalendarDAO dao) {
        this(dao, Clock.systemDefaultZone());
    }

    SalesCalendarServiceImpl(SalesCalendarDAO dao, Clock clock) {
        this.dao = dao;
        this.clock = clock;
    }

    @Override
    public SalesCalendarResultVO listEvents(Long tenantId, String userId, SalesCalendarSearchVO search)
            throws Exception {
        validatePrincipal(tenantId, userId);
        if (search == null) {
            throw badRequest("검색 조건을 입력해 주세요.");
        }
        validatePeriod(search.getStartDate(), search.getEndDate());
        Set<String> include = parseInclude(search.getInclude());
        String shipmentFilter = normalizeFilter(search.getShipmentStatus(), SHIPMENT_FILTERS, "출하 상태");
        String statementFilter = normalizeFilter(search.getStatementStatus(), TRI_FILTERS, "거래명세서 상태");
        String closingFilter = normalizeFilter(search.getClosingStatus(), TRI_FILTERS, "매출마감 상태");

        // 테넌트는 요청 값이 아니라 로그인 사용자에서만 정한다.
        search.setTenantId(tenantId);
        search.setKeyword(trimToNull(search.getKeyword()));
        search.setCustomerKeyword(trimToNull(search.getCustomerKeyword()));
        search.setItemKeyword(trimToNull(search.getItemKeyword()));
        search.setOrderNo(trimToNull(search.getOrderNo()));
        LocalDate today = LocalDate.now(clock);

        List<SalesCalendarEventVO> events = new ArrayList<SalesCalendarEventVO>();
        SalesCalendarSummaryVO summary = new SalesCalendarSummaryVO();
        List<SalesCalendarEventVO> orderLines = new ArrayList<SalesCalendarEventVO>();
        if (include.contains(KIND_ORDER_DUE)) {
            for (SalesCalendarEventVO line : nullSafe(dao.selectOrderDueEvents(search))) {
                applyOrderDueStatus(line, today);
                orderLines.add(line);
                if (line.isLate()) {
                    summary.setLateOrderLines(summary.getLateOrderLines() + 1);
                }
            }
        }
        if (include.contains(KIND_PLAN)) {
            for (SalesCalendarEventVO plan : nullSafe(dao.selectPlanEvents(search))) {
                applyPlanStatus(plan, today);
                plan.setOrderLate(isPlanOrderLineLate(plan, today));
                if (!matchesPlanFilters(plan, shipmentFilter, statementFilter, closingFilter)) {
                    continue;
                }
                events.add(plan);
                summary.setTotalPlans(summary.getTotalPlans() + 1);
                if ("DONE".equals(plan.getShipmentStatus())) {
                    summary.setCompletedPlans(summary.getCompletedPlans() + 1);
                } else {
                    summary.setScheduledPlans(summary.getScheduledPlans() + 1);
                }
                if (plan.isLate()) {
                    summary.setLatePlans(summary.getLatePlans() + 1);
                }
            }
        }
        // 출하계획이 있는 수주 라인은 계획 칩이 대신하므로 칩으로 중복해서 내보내지 않는다(계획 없는 라인만 남긴다).
        for (SalesCalendarEventVO line : orderLines) {
            if (!line.isHasPlan() && matchesLineFilters(line, shipmentFilter, statementFilter, closingFilter)) {
                events.add(line);
            }
        }
        Collections.sort(events, EVENT_ORDER);
        SalesCalendarResultVO result = new SalesCalendarResultVO();
        result.setEvents(events);
        result.setSummary(summary);
        return result;
    }

    @Override
    public SalesCalendarPlanDetailVO getPlanDetail(Long tenantId, String userId, Long planDetailId)
            throws Exception {
        validatePrincipal(tenantId, userId);
        Map<String, Object> params = detailParams(tenantId, planDetailId);
        SalesCalendarEventVO event = dao.selectPlanEvent(params);
        if (event == null) {
            throw notFound("출하계획을 찾을 수 없습니다.");
        }
        applyPlanStatus(event, LocalDate.now(clock));
        SalesCalendarPlanDetailVO detail = new SalesCalendarPlanDetailVO();
        detail.setEvent(event);
        detail.setDeliveries(nullSafe(dao.selectLinkedDeliveries(params)));
        if (event.getSalesDeliveryPlanId() != null) {
            detail.setAuthor(dao.selectPlanAuthor(authorParams(tenantId, event.getSalesDeliveryPlanId())));
        }
        return detail;
    }

    private static Map<String, Object> authorParams(Long tenantId, Long documentId) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("documentId", documentId);
        return params;
    }

    @Override
    public SalesCalendarItemStockVO getItemStock(Long tenantId, String userId, Long materialId) throws Exception {
        validatePrincipal(tenantId, userId);
        if (materialId == null || materialId < 1L) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "품목을 확인해 주세요.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("materialId", materialId);
        SalesCalendarItemStockVO stock = new SalesCalendarItemStockVO();
        stock.setMaterialId(materialId);
        List<SalesCalendarStockWarehouseVO> warehouses = nullSafe(dao.selectOnhandByWarehouse(params));
        BigDecimal onhand = BigDecimal.ZERO;
        for (SalesCalendarStockWarehouseVO warehouse : warehouses) {
            if (warehouse.getStockQty() != null) {
                onhand = onhand.add(warehouse.getStockQty());
            }
        }
        stock.setOnhandQty(onhand);
        stock.setWarehouses(warehouses);
        stock.setRecentReceipts(nullSafe(dao.selectRecentMovements(movementParams(params, "PURCHASE_RECEIPT", 1))));
        stock.setRecentDeliveries(nullSafe(dao.selectRecentMovements(movementParams(params, "SALES_DELIVERY", -1))));
        stock.setIncoming(nullSafe(dao.selectIncomingOrders(params)));
        return stock;
    }

    private Map<String, Object> movementParams(Map<String, Object> base, String ioType, int ioSign) {
        Map<String, Object> params = new HashMap<String, Object>(base);
        params.put("ioType", ioType);
        params.put("ioSign", ioSign);
        params.put("limit", RECENT_MOVEMENT_LIMIT);
        return params;
    }

    @Override
    public SalesCalendarOrderLineDetailVO getOrderLineDetail(Long tenantId, String userId, Long orderDetailId)
            throws Exception {
        validatePrincipal(tenantId, userId);
        Map<String, Object> params = detailParams(tenantId, orderDetailId);
        SalesCalendarEventVO event = dao.selectOrderDueEvent(params);
        if (event == null) {
            throw notFound("수주 품목 라인을 찾을 수 없습니다.");
        }
        LocalDate today = LocalDate.now(clock);
        applyOrderDueStatus(event, today);
        List<SalesCalendarEventVO> plans = new ArrayList<SalesCalendarEventVO>(
                nullSafe(dao.selectPlansOfOrderLine(params)));
        for (SalesCalendarEventVO plan : plans) {
            applyPlanStatus(plan, today);
        }
        SalesCalendarOrderLineDetailVO detail = new SalesCalendarOrderLineDetailVO();
        detail.setEvent(event);
        detail.setPlans(plans);
        if (event.getSalesOrderId() != null) {
            detail.setAuthor(dao.selectOrderAuthor(authorParams(tenantId, event.getSalesOrderId())));
        }
        return detail;
    }

    private static final Comparator<SalesCalendarEventVO> EVENT_ORDER = new Comparator<SalesCalendarEventVO>() {
        @Override
        public int compare(SalesCalendarEventVO a, SalesCalendarEventVO b) {
            int byDate = a.getEventDate().compareTo(b.getEventDate());
            if (byDate != 0) {
                return byDate;
            }
            int byKind = a.getKind().compareTo(b.getKind()); // ORDER_DUE < PLAN 이므로 뒤집는다
            if (byKind != 0) {
                return -byKind;
            }
            return a.getEventId().compareTo(b.getEventId());
        }
    };

    private void applyPlanStatus(SalesCalendarEventVO plan, LocalDate today) {
        BigDecimal shipped = plan.getShippedQty() == null ? BigDecimal.ZERO : plan.getShippedQty();
        plan.setShippedQty(shipped);
        plan.setShipmentStatus(SalesCalendarStatusRules.shipmentStatus(plan.getQty(), shipped));
        plan.setRemainingQty(SalesCalendarStatusRules.remaining(plan.getQty(), shipped));
        plan.setLate(SalesCalendarStatusRules.isLate(LocalDate.parse(plan.getEventDate()), today,
                plan.getShipmentStatus()));
        plan.setStatementStatus(SalesCalendarStatusRules.triState(plan.getDeliveryCount(), plan.getStatementedCount()));
        plan.setClosingStatus(SalesCalendarStatusRules.triState(plan.getDeliveryCount(), plan.getClosedCount()));
    }

    private void applyOrderDueStatus(SalesCalendarEventVO line, LocalDate today) {
        BigDecimal shipped = line.getShippedQty() == null ? BigDecimal.ZERO : line.getShippedQty();
        line.setShippedQty(shipped);
        line.setShipmentStatus(SalesCalendarStatusRules.shipmentStatus(line.getQty(), shipped));
        line.setRemainingQty(SalesCalendarStatusRules.remaining(line.getQty(), shipped));
        line.setLate(SalesCalendarStatusRules.isOrderLineLate(LocalDate.parse(line.getEventDate()), today,
                line.getQty(), shipped, line.isClosedOrCancelled()));
    }

    /** 계획 칩이 속한 수주 라인의 납기 지연. 라인 납기가 조회 기간 밖이어도(납기를 넘겨 계획을 미룬 경우) 판정되도록 계획 쿼리가 읽어 온 값을 쓴다. */
    private boolean isPlanOrderLineLate(SalesCalendarEventVO plan, LocalDate today) {
        if (plan.getOrderDueDt() == null) {
            return false;
        }
        return SalesCalendarStatusRules.isOrderLineLate(LocalDate.parse(plan.getOrderDueDt()), today,
                plan.getOrderQty(), plan.getOrderShippedQty(), plan.isOrderClosed());
    }

    private boolean matchesPlanFilters(SalesCalendarEventVO plan, String shipment, String statement, String closing) {
        if (shipment != null) {
            // 칩이 빨갛게 보이는 경우(계획일 지연 또는 수주 납기 지연)는 모두 '지연'으로 본다.
            boolean ok = "LATE".equals(shipment) ? (plan.isLate() || plan.isOrderLate()) : shipment.equals(plan.getShipmentStatus());
            if (!ok) {
                return false;
            }
        }
        if (statement != null && !statement.equals(plan.getStatementStatus())) {
            return false;
        }
        return closing == null || closing.equals(plan.getClosingStatus());
    }

    /** 계획 없는 수주 라인 칩에도 같은 상태 필터를 적용한다. 거래명세서·매출마감은 시작 전이므로 NONE이다. */
    private boolean matchesLineFilters(SalesCalendarEventVO line, String shipment, String statement, String closing) {
        if (shipment != null) {
            boolean ok = "LATE".equals(shipment) ? line.isLate() : shipment.equals(line.getShipmentStatus());
            if (!ok) {
                return false;
            }
        }
        if (statement != null && !"NONE".equals(statement)) {
            return false;
        }
        return closing == null || "NONE".equals(closing);
    }

    private void validatePrincipal(Long tenantId, String userId) {
        if (tenantId == null || tenantId < 1L || !StringUtils.hasText(userId)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private void validatePeriod(String start, String end) {
        LocalDate from = parseDate(start);
        LocalDate to = parseDate(end);
        if (from == null || to == null || from.isAfter(to)) {
            throw badRequest("조회 기간을 올바르게 입력해 주세요.");
        }
        if (ChronoUnit.DAYS.between(from, to) + 1 > MAX_PERIOD_DAYS) {
            throw badRequest("조회 기간은 최대 " + MAX_PERIOD_DAYS + "일까지 가능합니다.");
        }
    }

    private LocalDate parseDate(String value) {
        if (value == null || !DATE_FORMAT.matcher(value).matches()) {
            return null;
        }
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    private Set<String> parseInclude(String include) {
        Set<String> result = new HashSet<String>();
        if (!StringUtils.hasText(include)) {
            result.add(KIND_PLAN);
            result.add(KIND_ORDER_DUE);
            return result;
        }
        for (String token : include.split(",")) {
            String value = token.trim().toUpperCase();
            if (!KIND_PLAN.equals(value) && !KIND_ORDER_DUE.equals(value)) {
                throw badRequest("표시 대상 값이 올바르지 않습니다.");
            }
            result.add(value);
        }
        return result;
    }

    private String normalizeFilter(String value, Set<String> allowed, String label) {
        String text = trimToNull(value);
        if (text == null) {
            return null;
        }
        String upper = text.toUpperCase();
        if (!allowed.contains(upper)) {
            throw badRequest(label + " 값이 올바르지 않습니다.");
        }
        return upper;
    }

    private String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private Map<String, Object> detailParams(Long tenantId, Long eventId) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("eventId", eventId);
        return params;
    }

    private <T> List<T> nullSafe(List<T> list) {
        return list == null ? Collections.<T>emptyList() : list;
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ResponseStatusException notFound(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }
}
