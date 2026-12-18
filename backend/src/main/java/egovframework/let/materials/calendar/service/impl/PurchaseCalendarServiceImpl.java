package egovframework.let.materials.calendar.service.impl;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.materials.calendar.domain.model.PurchaseCalendarEventVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarItemStockVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarOrderLineDetailVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarResultVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSearchVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarStockWarehouseVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSummaryVO;
import egovframework.let.materials.calendar.domain.repository.PurchaseCalendarDAO;
import egovframework.let.materials.calendar.service.PurchaseCalendarService;

@Service
public class PurchaseCalendarServiceImpl implements PurchaseCalendarService {
    static final int MAX_PERIOD_DAYS = 93;
    private static final int RECENT_MOVEMENT_LIMIT = 5;

    private final PurchaseCalendarDAO dao;
    private final Clock clock;

    @Autowired
    public PurchaseCalendarServiceImpl(PurchaseCalendarDAO dao) {
        this(dao, Clock.systemDefaultZone());
    }

    PurchaseCalendarServiceImpl(PurchaseCalendarDAO dao, Clock clock) {
        this.dao = dao;
        this.clock = clock;
    }

    @Override
    public PurchaseCalendarResultVO listEvents(Long tenantId, PurchaseCalendarSearchVO search) throws Exception {
        LocalDate start = parseDate(search.getStartDate(), "조회 시작일");
        LocalDate end = parseDate(search.getEndDate(), "조회 종료일");
        if (start.isAfter(end)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "조회 기간의 시작일과 종료일을 확인해 주세요.");
        }
        if (ChronoUnit.DAYS.between(start, end) + 1 > MAX_PERIOD_DAYS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "조회 기간은 최대 " + MAX_PERIOD_DAYS + "일까지 가능합니다.");
        }
        // 테넌트는 요청 값이 아니라 로그인 사용자에서만 정한다.
        search.setTenantId(tenantId);

        List<PurchaseCalendarEventVO> events = dao.selectEvents(search);
        LocalDate today = LocalDate.now(clock);
        for (PurchaseCalendarEventVO event : events) {
            applyStatus(event, today);
        }
        events = filterByProgress(events, search.getProgressFilter());

        PurchaseCalendarResultVO result = new PurchaseCalendarResultVO();
        result.setEvents(events);
        result.setSummary(buildSummary(events));
        return result;
    }

    @Override
    public PurchaseCalendarOrderLineDetailVO getOrderLineDetail(Long tenantId, Long purchaseOrderDetailId) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("eventId", purchaseOrderDetailId);

        PurchaseCalendarEventVO event = dao.selectEvent(params);
        if (event == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "발주 상세를 찾을 수 없습니다.");
        }
        applyStatus(event, LocalDate.now(clock));

        Map<String, Object> authorParams = new HashMap<>();
        authorParams.put("tenantId", tenantId);
        authorParams.put("documentId", event.getPurchaseOrderId());

        PurchaseCalendarOrderLineDetailVO detail = new PurchaseCalendarOrderLineDetailVO();
        detail.setEvent(event);
        detail.setAuthor(dao.selectOrderAuthor(authorParams));
        detail.setLinkedArrivals(dao.selectLinkedArrivals(params));
        detail.setLinkedInspections(dao.selectLinkedInspections(params));
        detail.setLinkedReceipts(dao.selectLinkedReceipts(params));
        return detail;
    }

    @Override
    public PurchaseCalendarItemStockVO getItemStock(Long tenantId, Long materialId) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("materialId", materialId);

        List<PurchaseCalendarStockWarehouseVO> warehouses = dao.selectOnhandByWarehouse(params);
        BigDecimal onhandQty = BigDecimal.ZERO;
        for (PurchaseCalendarStockWarehouseVO warehouse : warehouses) {
            onhandQty = onhandQty.add(warehouse.getStockQty());
        }

        Map<String, Object> receiptParams = new HashMap<>(params);
        receiptParams.put("ioType", "PURCHASE_RECEIPT");
        receiptParams.put("ioSign", (short) 1);
        receiptParams.put("limit", RECENT_MOVEMENT_LIMIT);

        Map<String, Object> outboundParams = new HashMap<>(params);
        outboundParams.put("ioType", "PURCHASE_OUTBOUND");
        outboundParams.put("ioSign", (short) -1);
        outboundParams.put("limit", RECENT_MOVEMENT_LIMIT);

        PurchaseCalendarItemStockVO stock = new PurchaseCalendarItemStockVO();
        stock.setMaterialId(materialId);
        stock.setOnhandQty(onhandQty);
        stock.setWarehouses(warehouses);
        stock.setRecentReceipts(dao.selectRecentMovements(receiptParams));
        stock.setRecentOutbound(dao.selectRecentMovements(outboundParams));
        stock.setIncoming(dao.selectIncomingOrders(params));
        return stock;
    }

    private void applyStatus(PurchaseCalendarEventVO event, LocalDate today) {
        String arrivalStatus = PurchaseCalendarStatusRules.arrivalStatus(event.getOrderQty(), event.getArrivedQty());
        boolean inspectRequired = "Y".equals(event.getInspectAt());
        String inspectionStatus = PurchaseCalendarStatusRules.inspectionStatus(
                inspectRequired, arrivalStatus, event.getArrivedQty(), event.getInspectPassQty());
        String receiptStatus = PurchaseCalendarStatusRules.receiptStatus(event.getOrderQty(), event.getReceivedQty());
        String closingStatus = PurchaseCalendarStatusRules.closingStatus(event.getReceiptCount(), event.getClosedCount());
        LocalDate deliveryDt = parseDateOrNull(event.getEventDate());

        event.setArrivalStatus(arrivalStatus);
        event.setInspectionStatus(inspectionStatus);
        event.setReceiptStatus(receiptStatus);
        event.setClosingStatus(closingStatus);
        event.setRemainQty(PurchaseCalendarStatusRules.remaining(event.getOrderQty(), event.getArrivedQty()));
        event.setLate(PurchaseCalendarStatusRules.isLate(deliveryDt, today, receiptStatus));
    }

    private List<PurchaseCalendarEventVO> filterByProgress(List<PurchaseCalendarEventVO> events, String progressFilter) {
        if (!StringUtils.hasText(progressFilter)) {
            return events;
        }
        List<PurchaseCalendarEventVO> filtered = new ArrayList<>();
        for (PurchaseCalendarEventVO event : events) {
            if (matchesProgress(event, progressFilter)) {
                filtered.add(event);
            }
        }
        return filtered;
    }

    private boolean matchesProgress(PurchaseCalendarEventVO event, String progressFilter) {
        switch (progressFilter) {
            case "RECEIVED":
                return "DONE".equals(event.getReceiptStatus());
            case "INSPECT_WAITING":
                return "Y".equals(event.getInspectAt()) && !"NONE".equals(event.getArrivalStatus())
                        && !"DONE".equals(event.getInspectionStatus());
            case "LATE":
                return event.isLate();
            case "CLOSING_PENDING":
                return "DONE".equals(event.getReceiptStatus()) && !"DONE".equals(event.getClosingStatus());
            default:
                return true;
        }
    }

    private PurchaseCalendarSummaryVO buildSummary(List<PurchaseCalendarEventVO> events) {
        PurchaseCalendarSummaryVO summary = new PurchaseCalendarSummaryVO();
        summary.setTotalOrders(events.size());
        int received = 0;
        int inspectWaiting = 0;
        int late = 0;
        int closingWaiting = 0;
        for (PurchaseCalendarEventVO event : events) {
            if ("DONE".equals(event.getReceiptStatus())) {
                received++;
            }
            if ("Y".equals(event.getInspectAt()) && !"NONE".equals(event.getArrivalStatus())
                    && !"DONE".equals(event.getInspectionStatus())) {
                inspectWaiting++;
            }
            if (event.isLate()) {
                late++;
            }
            if ("DONE".equals(event.getReceiptStatus()) && !"DONE".equals(event.getClosingStatus())) {
                closingWaiting++;
            }
        }
        summary.setReceivedCount(received);
        summary.setInspectWaitingCount(inspectWaiting);
        summary.setLateCount(late);
        summary.setClosingWaitingCount(closingWaiting);
        return summary;
    }

    private LocalDate parseDate(String value, String label) {
        LocalDate parsed = parseDateOrNull(value);
        if (parsed == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " 형식을 확인해 주세요.");
        }
        return parsed;
    }

    private LocalDate parseDateOrNull(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        try {
            return LocalDate.parse(value);
        } catch (Exception cause) {
            return null;
        }
    }
}
