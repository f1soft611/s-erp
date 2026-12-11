package egovframework.let.sales.shipment.delivery.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliverySourceOrderHeaderVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliverySourceOrderSearchVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliverySourceOrderVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStatusSearchVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStatusVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStockProcessRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryVO;
import egovframework.let.sales.shipment.delivery.domain.repository.SalesDeliveryDAO;
import egovframework.let.sales.shipment.delivery.service.SalesDeliveryService;
import egovframework.let.sales.shipment.deliveryplan.service.SalesDeliveryPlanService;
import egovframework.let.sales.shipment.statement.service.impl.SalesStatementServiceImpl;
import egovframework.let.sales.order.status.service.SalesLineStatusService;
import egovframework.let.stock.ledger.domain.model.StockUnitKeyVO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;
import egovframework.com.cmm.DecimalPolicy;
import egovframework.let.sales.common.service.SalesAmountCalculator;
import egovframework.com.cmm.DecimalColumnContract;

@Service("salesDeliveryService")
public class SalesDeliveryServiceImpl extends EgovAbstractServiceImpl implements SalesDeliveryService {
    private static final String DELIVERY_NO_GENERATOR_KEY = "SALES_DELIVERY_NO";
    private static final String DIRECT = "DIRECT";
    private static final String ORDER = "ORDER";
    private static final BigDecimal ZERO = new BigDecimal("0.00");
    private static final String STOCK_NA = "NA";
    private static final String STOCK_APPLIED = "APPLIED";
    private static final String STOCK_PENDING = "PENDING";
    /** 재고 부족 409 응답 접두어. 화면은 이 표시로 "재고 미처리로 저장" 확인창을 띄운다. */
    static final String STOCK_CONFIRM_MARKER = "[STOCK_PENDING_CONFIRM_REQUIRED]";

    private final SalesDeliveryDAO salesDeliveryDAO;
    private final IdSequenceService idSequenceService;
    private final SalesDeliveryPlanService planService;
    private final SystemPolicyService systemPolicyService;
    private final SalesStatementServiceImpl statementService;
    private final SystemChangeHistoryService history;
    private final SalesLineStatusService lineStatus;
    private final SalesDeliveryStockRecorder stockRecorder;

    public SalesDeliveryServiceImpl(SalesDeliveryDAO salesDeliveryDAO, IdSequenceService idSequenceService,
            SalesDeliveryPlanService planService, SystemPolicyService systemPolicyService,
            SalesStatementServiceImpl statementService, SystemChangeHistoryService history,
            SalesLineStatusService lineStatus, SalesDeliveryStockRecorder stockRecorder) {
        this.salesDeliveryDAO = salesDeliveryDAO;
        this.idSequenceService = idSequenceService;
        this.planService = planService;
        this.systemPolicyService = systemPolicyService;
        this.statementService = statementService;
        this.history = history;
        this.lineStatus = lineStatus;
        this.stockRecorder = stockRecorder;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public SalesDeliveryVO createDelivery(Long tenantId, String userId, SalesDeliveryRequestVO payload)
            throws Exception {
        validatePrincipal(tenantId, userId);
        validatePayload(payload);
        validatePrimaryOrder(payload);
        Map<Long, SalesDeliverySourceOrderHeaderVO> sourceOrders =
                lockAndValidateOrders(tenantId, payload, Collections.<SalesDeliveryDetailVO>emptyList(), false);
        validateCustomer(tenantId, payload.getCustomerId());
        DecimalPolicy decimalPolicy = DecimalPolicy.forModule("SALES", systemPolicyService.getGridDecimals(tenantId),
                DecimalColumnContract.forDocument("sales.delivery"));
        decimalPolicy.verifySnapshot(payload.getDecimalPolicy());
        decimalPolicy.verifyColumnContract(payload.getDecimalColumns());
        List<PreparedDetail> details = prepareDetails(tenantId, payload, sourceOrders, null, null, decimalPolicy);
        BigDecimal total = sumTotals(details, decimalPolicy);
        // 재고: 입력 검증 → 현재고 잠금(정렬 순서) → 상세별 가용 판정. 저장·수불 기록보다 먼저 한다.
        List<StockLine> stock = validateStockLines(tenantId, payload, details, decimalPolicy);
        List<StockUnitKeyVO> planned = plannedKeys(details, stock);
        if (!planned.isEmpty()) {
            stockRecorder.lockStock(tenantId, null, planned);
        }
        decideStock(tenantId, details, stock, null);
        String deliveryNo = generateDeliveryNo(tenantId, payload.getDeliveryDt());

        Map<String, Object> header = new HashMap<String, Object>();
        header.put("tenantId", tenantId);
        header.put("deliveryNo", deliveryNo);
        header.put("deliveryDt", payload.getDeliveryDt());
        header.put("deliveryType", payload.getDeliveryType());
        header.put("customerId", payload.getCustomerId());
        header.put("salesOrderId", payload.getSalesOrderId());
        header.put("deliveryPlace", normalize(payload.getDeliveryPlace()));
        header.put("deliveryMethod", normalize(payload.getDeliveryMethod()));
        header.put("remark", normalize(payload.getRemark()));
        header.put("totalAmt", total);
        header.put("createdBy", userId);
        Long deliveryId = salesDeliveryDAO.insertDeliveryHeader(header);
        if (deliveryId == null || deliveryId.longValue() < 1L) {
            throw new IllegalStateException("출하 헤더 저장에 실패했습니다.");
        }

        persistDetails(new DeliveryRef(tenantId, userId, deliveryId, deliveryNo, payload.getDeliveryDt()),
                payload.getDeliveryType(), details, stock);
        adjustDeliveryShippedQty(tenantId, userId, details, Collections.<SalesDeliveryDetailVO>emptyList());
        adjustPlanDeliveredQty(tenantId, userId, details, Collections.<SalesDeliveryDetailVO>emptyList());
        if ("AUTO".equals(systemPolicyService.getStatementIssueMode(tenantId))) {
            // 같은 트랜잭션에서 발행하므로 명세서 실패 시 출하 저장도 함께 롤백된다.
            statementService.create(tenantId, userId, deliveryId, payload.getDeliveryDt().toString(), "출하등록 자동 발행");
        }
        lineStatus.recalculate(tenantId, userId, affectedOrderIds(details, Collections.<SalesDeliveryDetailVO>emptyList()));
        SalesDeliveryVO created = getDelivery(tenantId, userId, deliveryId);
        history.recordCreateWithSnapshot(ChangeDoc.SALES_DELIVERY, tenantId, userId, deliveryId, deliveryNo,
                () -> getDelivery(tenantId, userId, deliveryId));
        return created;
    }

    @Override
    public SalesDeliveryVO getDelivery(Long tenantId, String userId, Long salesDeliveryId) throws Exception {
        validatePrincipal(tenantId, userId);
        validateDeliveryId(salesDeliveryId);
        SalesDeliveryVO delivery = salesDeliveryDAO.selectDelivery(
                deliveryParams(tenantId, salesDeliveryId));
        if (delivery == null) {
            throw deliveryNotFound();
        }
        List<SalesDeliveryDetailVO> details = salesDeliveryDAO.selectDeliveryDetails(
                deliveryParams(tenantId, salesDeliveryId));
        attachLots(details, salesDeliveryDAO.selectDeliveryLots(deliveryParams(tenantId, salesDeliveryId)));
        delivery.setDetails(details);
        delivery.setWriter(userId.equals(delivery.getCreatedBy()));
        return delivery;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public SalesDeliveryVO updateDelivery(Long tenantId, String userId, Long salesDeliveryId,
            SalesDeliveryRequestVO payload) throws Exception {
        validatePrincipal(tenantId, userId);
        validateDeliveryId(salesDeliveryId);
        validatePayload(payload);
        Map<String, Object> params = deliveryParams(tenantId, salesDeliveryId);
        SalesDeliveryVO stored = salesDeliveryDAO.lockDeliveryHeader(params);
        if (stored == null) {
            throw deliveryNotFound();
        }
        SalesDeliveryVO observed = salesDeliveryDAO.selectDelivery(params);
        if (observed == null) {
            throw deliveryNotFound();
        }
        validateDeliveryLink(observed, payload);
        List<SalesDeliveryDetailVO> observedDetails = salesDeliveryDAO.selectDeliveryDetails(params);
        if (observedDetails == null) {
            observedDetails = new ArrayList<SalesDeliveryDetailVO>();
        }
        Map<Long, SalesDeliverySourceOrderHeaderVO> sourceOrders =
                lockAndValidateOrders(tenantId, payload, observedDetails, true);
        requireNoStatementOrClosing(params);
        validateDeliveryLink(stored, payload);
        validateCustomer(tenantId, payload.getCustomerId());
        List<SalesDeliveryDetailVO> oldDetails = salesDeliveryDAO.selectDeliveryDetails(params);
        if (oldDetails == null) {
            oldDetails = new ArrayList<SalesDeliveryDetailVO>();
        }
        SalesDeliveryVO before = salesDeliveryDAO.selectDelivery(params);
        if (before == null) {
            throw deliveryNotFound();
        }
        List<SalesDeliveryLotVO> oldLots = salesDeliveryDAO.selectDeliveryLots(params);
        attachLots(oldDetails, oldLots);
        before.setDetails(oldDetails);
        DecimalPolicy decimalPolicy = DecimalPolicy.forModule("SALES", systemPolicyService.getGridDecimals(tenantId),
                DecimalColumnContract.forDocument("sales.delivery"));
        decimalPolicy.verifySnapshot(payload.getDecimalPolicy());
        decimalPolicy.verifyColumnContract(payload.getDecimalColumns());
        List<PreparedDetail> details = prepareDetails(
                tenantId, payload, sourceOrders, linkedPlanQuantities(oldDetails), linkedOrderQuantities(oldDetails), decimalPolicy);
        BigDecimal total = sumTotals(details, decimalPolicy);
        // 연동 이전 납품(모든 상세 NA)은 NA를 유지하고 재고를 건드리지 않는다(요청의 창고·LOT는 무시).
        boolean legacy = isLegacyStock(oldDetails);
        List<StockLine> stock = null;
        if (!legacy) {
            stock = validateStockLines(tenantId, payload, details, decimalPolicy);
            // 이 납품이 이미 건드린 키(sourceId)와 새 키를 합쳐 정렬 순서로 먼저 잠근다.
            stockRecorder.lockStock(tenantId, salesDeliveryId, plannedKeys(details, stock));
            decideStock(tenantId, details, stock, salesDeliveryId);
        }

        Map<String, Object> header = deliveryParams(tenantId, salesDeliveryId);
        header.put("deliveryDt", payload.getDeliveryDt());
        header.put("deliveryPlace", normalize(payload.getDeliveryPlace()));
        header.put("deliveryMethod", normalize(payload.getDeliveryMethod()));
        header.put("remark", normalize(payload.getRemark()));
        header.put("totalAmt", total);
        header.put("updatedBy", userId);
        if (salesDeliveryDAO.updateDeliveryHeader(header) != 1) {
            throw deliveryNotFound();
        }
        if (!legacy) {
            // 반영 완료 LOT의 수불을 먼저 모두 반대분개(재고 복원)한 뒤 새 값을 기록한다. 미처리 상세는 되돌릴 수불이 없다.
            reverseAppliedLots(tenantId, userId, oldDetails, oldLots);
        }
        salesDeliveryDAO.deleteDeliveryLots(params);
        salesDeliveryDAO.deleteDeliveryDetails(params);
        persistDetails(new DeliveryRef(tenantId, userId, salesDeliveryId, before.getDeliveryNo(),
                payload.getDeliveryDt()), payload.getDeliveryType(), details, stock);
        adjustDeliveryShippedQty(tenantId, userId, details, oldDetails);
        adjustPlanDeliveredQty(tenantId, userId, details, oldDetails);
        lineStatus.recalculate(tenantId, userId, affectedOrderIds(details, oldDetails));
        SalesDeliveryVO updated = getDelivery(tenantId, userId, salesDeliveryId);
        history.recordUpdate(ChangeDoc.SALES_DELIVERY, tenantId, userId, salesDeliveryId,
                before.getDeliveryNo(), before, updated);
        return updated;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deleteDelivery(Long tenantId, String userId, Long salesDeliveryId) throws Exception {
        validatePrincipal(tenantId, userId);
        validateDeliveryId(salesDeliveryId);
        Map<String, Object> params = deliveryParams(tenantId, salesDeliveryId);
        SalesDeliveryVO stored = salesDeliveryDAO.lockDeliveryHeader(params);
        if (stored == null) {
            throw deliveryNotFound();
        }
        SalesDeliveryVO observed = salesDeliveryDAO.selectDelivery(params);
        if (observed == null) {
            throw deliveryNotFound();
        }
        List<SalesDeliveryDetailVO> observedDetails = salesDeliveryDAO.selectDeliveryDetails(params);
        if (observedDetails == null) {
            observedDetails = new ArrayList<SalesDeliveryDetailVO>();
        }
        if (ORDER.equals(observed.getDeliveryType())) {
            lockExistingSourceOrders(tenantId, observed.getSalesOrderId(), observed.getCustomerId(), observedDetails);
        }
        if (!same(observed.getDeliveryType(), stored.getDeliveryType())
                || !same(observed.getCustomerId(), stored.getCustomerId())
                || !same(observed.getSalesOrderId(), stored.getSalesOrderId())) {
            throw conflict("출하 연결이 조회 중 변경되었습니다. 다시 시도해 주세요.");
        }
        requireNoStatementOrClosing(params);
        SalesDeliveryVO before = salesDeliveryDAO.selectDelivery(params);
        if (before == null) {
            throw deliveryNotFound();
        }
        List<SalesDeliveryDetailVO> details = salesDeliveryDAO.selectDeliveryDetails(params);
        List<SalesDeliveryLotVO> lots = salesDeliveryDAO.selectDeliveryLots(params);
        attachLots(details, lots);
        before.setDetails(details == null ? Collections.<SalesDeliveryDetailVO>emptyList() : details);
        if (details != null && hasAppliedStock(details)) {
            // 교착 방지: 되돌릴 현재고 행을 정렬 순서로 먼저 잠근 뒤 반영 완료 LOT만 반대분개한다(원 수불일 마감 검사 포함).
            stockRecorder.lockStock(tenantId, salesDeliveryId, null);
            reverseAppliedLots(tenantId, userId, details, lots);
        }
        if (details != null && ORDER.equals(stored.getDeliveryType())) {
            adjustDeliveryShippedQty(tenantId, userId, Collections.<PreparedDetail>emptyList(), details);
            adjustPlanDeliveredQty(tenantId, userId, Collections.<PreparedDetail>emptyList(), details);
        }
        Map<String, Object> deleteParams = deliveryParams(tenantId, salesDeliveryId);
        deleteParams.put("updatedBy", userId);
        if (salesDeliveryDAO.softDeleteDeliveryHeader(deleteParams) != 1) {
            throw deliveryNotFound();
        }
        if (details != null) {
            lineStatus.recalculate(tenantId, userId,
                    affectedOrderIds(Collections.<PreparedDetail>emptyList(), details));
        }
        history.recordDelete(ChangeDoc.SALES_DELIVERY, tenantId, userId, salesDeliveryId,
                before.getDeliveryNo(), before);
    }

    @Override
    public List<SalesDeliverySourceOrderVO> listSourceOrders(Long tenantId,
            SalesDeliverySourceOrderSearchVO search) throws Exception {
        validateTenant(tenantId);
        if (search == null) {
            throw badRequest("수주일자 기준일을 입력해 주세요.");
        }
        LocalDate orderDtFrom = parseSourceSearchDate(search.getOrderDtFrom(), "수주일자", true);
        LocalDate orderDtTo = parseSourceSearchDate(search.getOrderDtTo(), "수주일자", true);
        if (orderDtFrom.isAfter(orderDtTo)) {
            throw badRequest("수주일자 시작일과 종료일을 확인해 주세요.");
        }
        LocalDate planDtFrom = parseSourceSearchDate(search.getPlanDtFrom(), "계획일자", false);
        LocalDate planDtTo = parseSourceSearchDate(search.getPlanDtTo(), "계획일자", false);
        if (planDtFrom != null && planDtTo != null && planDtFrom.isAfter(planDtTo)) {
            throw badRequest("계획일자 시작일과 종료일을 확인해 주세요.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("keyword", normalize(search.getKeyword()));
        params.put("orderDtFrom", orderDtFrom);
        params.put("orderDtTo", orderDtTo);
        params.put("orderNo", normalize(search.getOrderNo()));
        params.put("customerKeyword", normalize(search.getCustomerKeyword()));
        params.put("materialKeyword", normalize(search.getMaterialKeyword()));
        params.put("planNo", normalize(search.getPlanNo()));
        params.put("planDtFrom", planDtFrom);
        params.put("planDtTo", planDtTo);
        params.put("limit", 200);
        return salesDeliveryDAO.selectSourceOrders(params);
    }

    @Override
    public List<SalesDeliveryStatusVO> listStatus(Long tenantId, String userId,
            SalesDeliveryStatusSearchVO search)
            throws Exception {
        validatePrincipal(tenantId, userId);
        if (search == null) {
            throw badRequest("출하일자 기간을 입력해 주세요.");
        }
        LocalDate from = parseDate(search.getDeliveryDtFrom());
        LocalDate to = parseDate(search.getDeliveryDtTo());
        if (from == null || to == null || from.isAfter(to)) {
            throw badRequest("출하일 시작일과 종료일을 올바르게 입력해 주세요.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("userId", userId);
        params.put("deliveryDtFrom", from);
        params.put("deliveryDtTo", to);
        params.put("keyword", normalize(search.getKeyword()));
        params.put("deliveryType", normalize(search.getDeliveryType()));
        params.put("customerKeyword", normalize(search.getCustomerKeyword()));
        params.put("materialKeyword", normalize(search.getMaterialKeyword()));
        params.put("deliveryNo", normalize(search.getDeliveryNo()));
        params.put("stockStatus", normalize(search.getStockStatus()));
        return salesDeliveryDAO.selectDeliveryStatus(params);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public SalesDeliveryVO processStock(Long tenantId, String userId, Long salesDeliveryId,
            SalesDeliveryStockProcessRequestVO payload) throws Exception {
        validatePrincipal(tenantId, userId);
        validateDeliveryId(salesDeliveryId);
        if (payload == null || payload.getDetails() == null || payload.getDetails().isEmpty()) {
            throw badRequest("재고 처리할 출하 상세를 선택해 주세요.");
        }
        Map<String, Object> params = deliveryParams(tenantId, salesDeliveryId);
        if (salesDeliveryDAO.lockDeliveryHeader(params) == null) {
            throw deliveryNotFound();
        }
        // 명세서·매출마감이 있어도 허용한다(설계 5.4.2). 창고·LOT만 받고 수량·단가·금액은 저장값을 그대로 쓴다.
        SalesDeliveryVO before = salesDeliveryDAO.selectDelivery(params);
        if (before == null) {
            throw deliveryNotFound();
        }
        List<SalesDeliveryDetailVO> current = salesDeliveryDAO.selectDeliveryDetails(params);
        attachLots(current, salesDeliveryDAO.selectDeliveryLots(params));
        before.setDetails(current);
        Map<Long, SalesDeliveryDetailVO> byId = new HashMap<Long, SalesDeliveryDetailVO>();
        if (current != null) {
            for (SalesDeliveryDetailVO detail : current) {
                byId.put(detail.getSalesDeliveryDetailId(), detail);
            }
        }
        DecimalPolicy decimalPolicy = DecimalPolicy.forModule("SALES", systemPolicyService.getGridDecimals(tenantId),
                DecimalColumnContract.forDocument("sales.delivery"));
        List<PreparedDetail> targets = new ArrayList<PreparedDetail>();
        List<StockLine> stock = new ArrayList<StockLine>();
        Set<Long> seen = new HashSet<Long>();
        int index = 0;
        for (SalesDeliveryStockProcessRequestVO.Detail request : payload.getDetails()) {
            index++;
            SalesDeliveryDetailVO stored = request == null ? null : byId.get(request.getSalesDeliveryDetailId());
            if (stored == null || !seen.add(stored.getSalesDeliveryDetailId())) {
                throw badRequest(index + "번째 재고 처리 대상 출하 상세가 올바르지 않습니다. 다시 조회해 주세요.");
            }
            if (!STOCK_PENDING.equals(stored.getStockStatus())) {
                throw conflict("재고 미처리 상세만 재고 처리할 수 있습니다. 다시 조회해 주세요.");
            }
            if (request.getLots() == null || request.getLots().isEmpty()) {
                throw badRequest(index + "번째 상세의 출고 창고와 LOT을 배정해 주세요.");
            }
            targets.add(new PreparedDetail(stored.getSalesDeliveryDetailId(), stored.getMaterialId(),
                    stored.getDeliveryQty()));
            requireUsableWarehouse(tenantId, request.getWarehouseId(), index + "번째 상세");
            stock.add(new StockLine(validWarehouse(request.getWarehouseId()), normalizeLots(request.getWarehouseId(),
                    request.getLots(), stored.getDeliveryQty(), decimalPolicy, index + "번째 상세")));
        }
        stockRecorder.lockStock(tenantId, salesDeliveryId, plannedKeys(targets, stock));
        // 이 경로는 동의 없이 부족하면 409. 같은 납품의 다른 반영 행은 되돌리지 않으므로 제외 원천 없이 판정한다.
        decideStock(tenantId, targets, stock, null);
        LocalDate today = today();
        LocalDateTime processedAt = LocalDateTime.now();
        DeliveryRef ref = new DeliveryRef(tenantId, userId, salesDeliveryId, before.getDeliveryNo(), today);
        for (int i = 0; i < targets.size(); i++) {
            PreparedDetail target = targets.get(i);
            StockLine line = stock.get(i);
            Map<String, Object> update = deliveryParams(tenantId, salesDeliveryId);
            update.put("salesDeliveryDetailId", target.savedDetailId);
            update.put("warehouseId", line.warehouseId);
            update.put("stockStatus", STOCK_APPLIED);
            update.put("processedAt", processedAt);
            update.put("processedBy", userId);
            // LOT 행은 상세의 창고와 복합 FK로 묶이므로 상세 창고를 먼저 갱신한다.
            if (salesDeliveryDAO.updateDetailStock(update) != 1) {
                throw conflict("출하 상세가 변경되었습니다. 다시 조회해 주세요.");
            }
            // 수불 일자 = 재고 처리일(오늘). 재고마감 기간이면 공통 서비스가 거부한다.
            recordLots(ref, target.savedDetailId, target.materialId, line);
        }
        SalesDeliveryVO updated = getDelivery(tenantId, userId, salesDeliveryId);
        history.recordUpdate(ChangeDoc.SALES_DELIVERY, tenantId, userId, salesDeliveryId,
                before.getDeliveryNo(), before, updated);
        return updated;
    }

    /** 재고 처리일 기준 오늘. 테스트에서 고정할 수 있도록 분리한다. */
    LocalDate today() {
        return LocalDate.now();
    }

    private void validatePrimaryOrder(SalesDeliveryRequestVO payload) {
        if (ORDER.equals(payload.getDeliveryType())) {
            Long firstOrderId = sourceOrderId(payload.getDetails().get(0), payload);
            if (!same(firstOrderId, payload.getSalesOrderId())) {
                throw badRequest("대표 수주와 첫 상세의 수주가 일치하지 않습니다.");
            }
        }
    }

    private Map<Long, SalesDeliverySourceOrderHeaderVO> lockAndValidateOrders(
            Long tenantId, SalesDeliveryRequestVO payload, List<SalesDeliveryDetailVO> existingDetails,
            boolean modifyingExisting) throws Exception {
        Map<Long, SalesDeliverySourceOrderHeaderVO> orders =
                new LinkedHashMap<Long, SalesDeliverySourceOrderHeaderVO>();
        if (DIRECT.equals(payload.getDeliveryType())) {
            return orders;
        }
        Set<Long> sourceIds = new HashSet<Long>();
        sourceIds.add(payload.getSalesOrderId());
        for (SalesDeliveryDetailRequestVO detail : payload.getDetails()) {
            sourceIds.add(sourceOrderId(detail, payload));
        }
        for (SalesDeliveryDetailVO detail : existingDetails) {
            if (detail.getSalesOrderId() != null) {
                sourceIds.add(detail.getSalesOrderId());
            }
        }
        List<Long> orderedIds = new ArrayList<Long>(sourceIds);
        Collections.sort(orderedIds);
        for (Long sourceId : orderedIds) {
            orders.put(sourceId, lockSourceOrderForReference(
                    tenantId, sourceId, payload.getCustomerId(), modifyingExisting));
        }
        return orders;
    }

    private void lockExistingSourceOrders(Long tenantId, Long primaryOrderId, Long customerId,
            List<SalesDeliveryDetailVO> details) throws Exception {
        Set<Long> sourceIds = new HashSet<Long>();
        sourceIds.add(primaryOrderId);
        for (SalesDeliveryDetailVO detail : details) {
            if (detail.getSalesOrderId() != null) {
                sourceIds.add(detail.getSalesOrderId());
            }
        }
        List<Long> orderedIds = new ArrayList<Long>(sourceIds);
        Collections.sort(orderedIds);
        for (Long sourceId : orderedIds) {
            lockSourceOrderForReference(tenantId, sourceId, customerId, true);
        }
    }

    private void validateDeliveryLink(SalesDeliveryVO delivery, SalesDeliveryRequestVO payload) {
        if (!same(delivery.getDeliveryType(), payload.getDeliveryType())
                || !same(delivery.getCustomerId(), payload.getCustomerId())
                || !same(delivery.getSalesOrderId(), payload.getSalesOrderId())) {
            throw conflict("저장된 출하구분, 거래처 및 수주 연결은 변경할 수 없습니다.");
        }
    }

    private SalesDeliverySourceOrderHeaderVO lockSourceOrderForReference(
            Long tenantId, Long salesOrderId, Long customerId, boolean modifyingExisting)
            throws Exception {
        if (salesOrderId == null || salesOrderId.longValue() < 1L) {
            throw badRequest("수주출하는 수주를 선택해야 합니다.");
        }
        SalesDeliverySourceOrderHeaderVO order = salesDeliveryDAO.lockSourceOrder(
                orderParams(tenantId, salesOrderId));
        if (order == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "수주를 찾을 수 없습니다.");
        }
        if (!same(order.getCustomerId(), customerId)) {
            throw conflict("수주 거래처와 출하 거래처가 일치하지 않습니다.");
        }
        // 수주 헤더는 모든 라인이 출하되면 출하완료가 된다. 기존 출하의 수정·삭제는 그 상태에서도 가능해야 한다.
        if (modifyingExisting ? isCancelledOrder(order.getStatus()) : isClosedOrder(order.getStatus())) {
            throw conflict("취소 또는 완료된 수주에는 출하할 수 없습니다.");
        }
        return order;
    }

    private List<PreparedDetail> prepareDetails(Long tenantId, SalesDeliveryRequestVO payload,
            Map<Long, SalesDeliverySourceOrderHeaderVO> sourceOrderHeaders, Map<Long, BigDecimal> oldPlanQuantities,
            Map<Long, BigDecimal> oldOrderQuantities, DecimalPolicy decimalPolicy)
            throws Exception {
        List<PreparedDetail> prepared = new ArrayList<PreparedDetail>();
        Map<Long, SalesDeliverySourceOrderVO> sourcePlans = new LinkedHashMap<Long, SalesDeliverySourceOrderVO>();
        Map<Long, SalesDeliverySourceOrderVO> sourceOrderLines = new LinkedHashMap<Long, SalesDeliverySourceOrderVO>();
        Map<Long, BigDecimal> orderQuantities = new LinkedHashMap<Long, BigDecimal>();
        Map<Long, List<Integer>> orderRows = new LinkedHashMap<Long, List<Integer>>();
        for (SalesDeliveryDetailRequestVO request : payload.getDetails()) {
            if (request == null || request.getMaterialId() == null || request.getMaterialId() < 1L) {
                throw badRequest("상세 품목을 선택해 주세요.");
            }
            if (!salesDeliveryDAO.existsActiveMaterial(referenceParams(tenantId, request.getMaterialId()))) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "사용 가능한 품목을 찾을 수 없습니다.");
            }
            PreparedDetail detail = prepareDetail(request, payload, sourceOrderHeaders, decimalPolicy);
            if (ORDER.equals(payload.getDeliveryType())) {
                SalesDeliverySourceOrderVO sourceLine =
                        validateSourceDetail(tenantId, payload, sourceOrderHeaders, request);
                sourcePlans.put(detail.salesDeliveryPlanDetailId, sourceLine);
                sourceOrderLines.put(detail.salesOrderDetailId, sourceLine);
                addQuantity(orderQuantities, detail.salesOrderDetailId, detail.deliveryQty);
                List<Integer> rowNumbers = orderRows.get(detail.salesOrderDetailId);
                if (rowNumbers == null) {
                    rowNumbers = new ArrayList<Integer>();
                    orderRows.put(detail.salesOrderDetailId, rowNumbers);
                }
                rowNumbers.add(request.getDisplayRowNumber());
            }
            prepared.add(detail);
        }
        if (ORDER.equals(payload.getDeliveryType())) {
            String policy = planService.getOverDeliveryPolicy(tenantId);
            List<String> excesses = new ArrayList<String>();
            for (int i = 0; i < prepared.size(); i++) {
                PreparedDetail detail = prepared.get(i);
                SalesDeliverySourceOrderVO line = sourcePlans.get(detail.salesDeliveryPlanDetailId);
                BigDecimal after = valueOrZero(line.getDeliveredQty())
                        .subtract(previousQuantity(oldPlanQuantities, detail.salesDeliveryPlanDetailId))
                        .add(detail.deliveryQty);
                validateCumulativeQuantity(after, "계획 누적출하수량", decimalPolicy);
                addExcess(excesses, excessLabel(line, Collections.singletonList(payload.getDetails().get(i).getDisplayRowNumber())),
                        "계획수량", line.getPlannedQty(), after, "WARN".equals(policy));
            }
            for (Map.Entry<Long, BigDecimal> entry : orderQuantities.entrySet()) {
                SalesDeliverySourceOrderVO line = sourceOrderLines.get(entry.getKey());
                BigDecimal after = valueOrZero(line.getShippedQty())
                        .subtract(previousQuantity(oldOrderQuantities, entry.getKey())).add(entry.getValue());
                validateCumulativeQuantity(after, "수주 누적출하수량", decimalPolicy);
                addExcess(excesses, excessLabel(line, orderRows.get(entry.getKey())),
                        "수주수량", line.getOrderQty(), after, "WARN".equals(policy));
            }
            if (!excesses.isEmpty()) {
                String message = String.join("; ", excesses);
                if (!"WARN".equals(policy)) {
                    throw conflict("초과출하 차단 정책입니다. " + message);
                }
                if (!payload.isOverDeliveryConfirmed()) {
                    throw conflict("[OVER_DELIVERY_CONFIRM_REQUIRED]초과출하를 저장하시겠습니까? " + message);
                }
            }
        }
        return prepared;
    }

    private BigDecimal previousQuantity(Map<Long, BigDecimal> quantities, Long detailId) {
        return quantities == null ? ZERO : valueOrZero(quantities.get(detailId));
    }

    private void validateCumulativeQuantity(BigDecimal quantity, String label, DecimalPolicy decimalPolicy) {
        if (quantity.signum() < 0) {
            throw conflict(label + "이 유효하지 않습니다. 다시 조회해 주세요.");
        }
        decimalPolicy.storedQuantity(quantity, label);
    }

    private void addExcess(List<String> excesses, String label, String baselineLabel, BigDecimal baseline,
            BigDecimal after, boolean warning) {
        if (baseline == null || baseline.signum() < 0) {
            throw conflict(label + "의 기준수량이 유효하지 않습니다.");
        }
        if (after.compareTo(baseline) > 0) {
            excesses.add(warning
                    ? label + ": " + baselineLabel + " " + displayQuantity(baseline)
                            + ", 저장 후 총 출하수량 " + displayQuantity(after)
                            + ", 초과수량 " + displayQuantity(after.subtract(baseline))
                    : label + ": " + baselineLabel + " " + displayQuantity(after.subtract(baseline)) + " 초과");
        }
    }

    private String excessLabel(SalesDeliverySourceOrderVO line, List<Integer> rowNumbers) {
        String name = line.getMaterialName() == null ? "" : line.getMaterialName().trim();
        String code = line.getMaterialCode() == null ? "" : line.getMaterialCode().trim();
        List<String> rows = new ArrayList<String>();
        for (Integer row : rowNumbers) {
            if (row != null) {
                rows.add(row.intValue() > 0 ? row + "행" : "숨겨진 행");
            }
        }
        return (rows.isEmpty() ? "" : String.join(", ", rows) + " ")
                + (name.isEmpty() ? (code.isEmpty() ? "출하 품목" : code) : name);
    }

    private String displayQuantity(BigDecimal quantity) {
        String value = quantity.stripTrailingZeros().toPlainString();
        int decimal = value.indexOf('.');
        String integer = decimal < 0 ? value : value.substring(0, decimal);
        return integer.replaceAll("\\B(?=(\\d{3})+(?!\\d))", ",")
                + (decimal < 0 ? "" : value.substring(decimal));
    }

    private SalesDeliverySourceOrderVO validateSourceDetail(Long tenantId, SalesDeliveryRequestVO payload,
            Map<Long, SalesDeliverySourceOrderHeaderVO> sourceOrders, SalesDeliveryDetailRequestVO request)
            throws Exception {
        Long salesOrderId = sourceOrderId(request, payload);
        Long detailId = request.getSalesOrderDetailId();
        Long planDetailId = request.getSalesDeliveryPlanDetailId();
        if (salesOrderId == null || detailId == null || detailId.longValue() < 1L
                || planDetailId == null || planDetailId.longValue() < 1L) {
            throw badRequest("수주출하 상세는 출하계획 상세를 선택해야 합니다.");
        }
        Map<String, Object> params = sourceDetailParams(tenantId, salesOrderId, detailId);
        params.put("salesDeliveryPlanDetailId", planDetailId);
        SalesDeliverySourceOrderVO line = salesDeliveryDAO.selectSourcePlanDetail(params);
        SalesDeliverySourceOrderHeaderVO order = sourceOrders.get(salesOrderId);
        if (line == null || !same(line.getSalesOrderId(), salesOrderId)
                || !same(line.getCustomerId(), payload.getCustomerId())
                || !same(line.getMaterialId(), request.getMaterialId())
                || !same(line.getSalesOrderDetailId(), detailId)
                || !same(line.getSalesDeliveryPlanDetailId(), planDetailId)
                || order == null || !same(order.getCustomerId(), payload.getCustomerId())) {
            throw conflict("출하계획 상세의 거래처, 품목 또는 수주 연결이 유효하지 않습니다.");
        }
        return line;
    }

    private PreparedDetail prepareDetail(SalesDeliveryDetailRequestVO request, SalesDeliveryRequestVO payload,
            Map<Long, SalesDeliverySourceOrderHeaderVO> sourceOrders, DecimalPolicy decimalPolicy) {
        if (request.getDeliveryQty() == null || request.getDeliveryQty().signum() <= 0) {
            throw badRequest("출하수량은 0보다 커야 합니다.");
        }
        if (request.getUnitPrice() == null || request.getUnitPrice().signum() < 0) {
            throw badRequest("단가는 0 이상이어야 합니다.");
        }
        if (request.getVatAmt() != null && request.getVatAmt().signum() < 0) {
            throw badRequest("부가세는 0 이상이어야 합니다.");
        }
        BigDecimal quantity = decimalPolicy.input("deliveryQty", request.getDeliveryQty(), "출하수량");
        BigDecimal unitPrice = decimalPolicy.input("unitPrice", request.getUnitPrice(), "단가");
        // 직납품은 과세·미포함, 수주출하는 행의 원천 수주 헤더 설정(없으면 과세·미포함)을 따른다.
        String taxType = SalesAmountCalculator.TAXABLE;
        boolean vatIncluded = false;
        if (ORDER.equals(payload.getDeliveryType()) && sourceOrders != null) {
            SalesDeliverySourceOrderHeaderVO order = sourceOrders.get(sourceOrderId(request, payload));
            if (order != null) {
                if (order.getTaxType() != null) {
                    taxType = order.getTaxType();
                }
                vatIncluded = "Y".equals(order.getVatIncludedAt());
            }
        }
        SalesAmountCalculator.Amounts amounts;
        try {
            amounts = SalesAmountCalculator.calculate(decimalPolicy, quantity, unitPrice, taxType, vatIncluded,
                    request.getVatAmt(), "supplyAmt", "vatAmt", "totalAmt");
        } catch (IllegalArgumentException exception) {
            throw badRequest(exception.getMessage());
        }
        BigDecimal supplyAmt = amounts.getSupplyAmt();
        BigDecimal vatAmt = amounts.getVatAmt();
        BigDecimal totalAmt = amounts.getTotalAmt();
        return new PreparedDetail(request.getMaterialId(), ORDER.equals(payload.getDeliveryType())
                ? sourceOrderId(request, payload) : null, request.getSalesOrderDetailId(),
                request.getSalesDeliveryPlanDetailId(), quantity, unitPrice, supplyAmt, vatAmt, totalAmt);
    }

    /**
     * 상세를 저장하고 반영 완료(APPLIED) 상세만 LOT 배정 행 저장 후 수불을 기록한다.
     * @param stock 상세별 재고 판정(연동 이전 납품은 null → 모든 상세 NA, 창고 없음)
     */
    private void persistDetails(DeliveryRef ref, String deliveryType, List<PreparedDetail> details,
            List<StockLine> stock) throws Exception {
        int lineNo = 1;
        for (int index = 0; index < details.size(); index++) {
            PreparedDetail detail = details.get(index);
            StockLine line = stock == null ? null : stock.get(index);
            Map<String, Object> params = new HashMap<String, Object>();
            params.put("salesDeliveryId", ref.deliveryId);
            params.put("tenantId", ref.tenantId);
            params.put("deliveryType", deliveryType);
            params.put("warehouseId", line == null ? null : line.warehouseId);
            params.put("stockStatus", line == null ? STOCK_NA : line.status);
            params.put("lineNo", lineNo++);
            params.put("materialId", detail.materialId);
            params.put("salesOrderId", detail.salesOrderId);
            params.put("salesOrderDetailId", detail.salesOrderDetailId);
            params.put("salesDeliveryPlanDetailId", detail.salesDeliveryPlanDetailId);
            params.put("deliveryQty", detail.deliveryQty);
            params.put("unitPrice", detail.unitPrice);
            params.put("supplyAmt", detail.supplyAmt);
            params.put("vatAmt", detail.vatAmt);
            params.put("totalAmt", detail.totalAmt);
            Long savedId = salesDeliveryDAO.insertDeliveryDetail(params);
            if (savedId == null || savedId.longValue() < 1L) {
                throw new IllegalStateException("출하 상세 저장에 실패했습니다.");
            }
            if (line != null && STOCK_APPLIED.equals(line.status)) {
                recordLots(ref, savedId, detail.materialId, line);
            }
        }
    }

    // ---- 재고 연계 (사양서 20261209_004 3.3·3.4절) ----

    /** LOT 배정 행을 lot_seq 1..n으로 저장하고 행마다 출고 수불을 기록한다(반영 완료 상세만 호출). */
    private void recordLots(DeliveryRef ref, Long detailId, Long materialId, StockLine line) throws Exception {
        int lotSeq = 1;
        for (SalesDeliveryLotRequestVO lot : line.lots) {
            Map<String, Object> params = deliveryParams(ref.tenantId, ref.deliveryId);
            params.put("salesDeliveryDetailId", detailId);
            params.put("warehouseId", line.warehouseId);
            params.put("lotSeq", lotSeq++);
            params.put("locationCode", lot.getLocationCode());
            params.put("lotId", lot.getLotId());
            params.put("deliveryQty", lot.getQty());
            Long lotRowId = salesDeliveryDAO.insertDeliveryLot(params);
            if (lotRowId == null || lotRowId.longValue() < 1L) {
                throw new IllegalStateException("출하 LOT 배정 저장에 실패했습니다.");
            }
            stockRecorder.recordOutbound(ref.tenantId, ref.userId, ref.deliveryId, ref.deliveryNo, ref.postingDt,
                    lotRowId, materialId, line.warehouseId, lot.getLocationCode(), lot.getLotId(), lot.getQty());
        }
    }

    /** 입력 검증 단계: 상세별 창고·LOT 배정을 정규화한다. 잠금 전이므로 재고는 보지 않는다. */
    private List<StockLine> validateStockLines(Long tenantId, SalesDeliveryRequestVO payload,
            List<PreparedDetail> details, DecimalPolicy decimalPolicy) throws Exception {
        boolean consent = Boolean.TRUE.equals(payload.getAllowStockPending());
        List<StockLine> lines = new ArrayList<StockLine>();
        for (int index = 0; index < details.size(); index++) {
            SalesDeliveryDetailRequestVO request = payload.getDetails().get(index);
            String label = (index + 1) + "행";
            List<SalesDeliveryLotRequestVO> lots = normalizeLots(request.getWarehouseId(), request.getLots(),
                    details.get(index).deliveryQty, decimalPolicy, label);
            if (lots.isEmpty() && !consent) {
                throw badRequest(label + ": 출고 창고와 LOT을 배정해 주세요.");
            }
            requireUsableWarehouse(tenantId, request.getWarehouseId(), label);
            lines.add(new StockLine(validWarehouse(request.getWarehouseId()), lots));
        }
        return lines;
    }

    private List<SalesDeliveryLotRequestVO> normalizeLots(Long warehouseId, List<SalesDeliveryLotRequestVO> lots,
            BigDecimal deliveryQty, DecimalPolicy decimalPolicy, String label) {
        List<SalesDeliveryLotRequestVO> normalized = new ArrayList<SalesDeliveryLotRequestVO>();
        if (lots == null || lots.isEmpty()) {
            return normalized;
        }
        if (validWarehouse(warehouseId) == null) {
            throw badRequest(label + ": 출고 창고를 선택해 주세요.");
        }
        Set<String> keys = new HashSet<String>();
        BigDecimal sum = BigDecimal.ZERO;
        for (SalesDeliveryLotRequestVO lot : lots) {
            if (lot == null || lot.getLotId() == null || lot.getLotId().longValue() < 1L) {
                throw badRequest(label + ": LOT을 선택해 주세요.");
            }
            if (lot.getQty() == null || lot.getQty().signum() <= 0) {
                throw badRequest(label + ": LOT 수량은 0보다 커야 합니다.");
            }
            String location = lot.getLocationCode() == null ? "" : lot.getLocationCode().trim();
            validateText(location, 50, label + " Location");
            if (!keys.add(lot.getLotId() + "|" + location)) {
                throw badRequest(label + ": 같은 Location·LOT을 중복 배정할 수 없습니다.");
            }
            SalesDeliveryLotRequestVO row = new SalesDeliveryLotRequestVO();
            row.setLotId(lot.getLotId());
            row.setLocationCode(location);
            row.setQty(decimalPolicy.input("deliveryQty", lot.getQty(), "LOT 수량"));
            sum = sum.add(row.getQty());
            normalized.add(row);
        }
        if (deliveryQty == null || sum.compareTo(deliveryQty) != 0) {
            throw badRequest(label + ": LOT 배정 수량 합계가 출하수량과 일치하지 않습니다.");
        }
        return normalized;
    }

    /** 창고가 지정되면 같은 테넌트의 사용 중 창고여야 한다(미처리 상세의 창고도 FK 오류·타 테넌트 ID 없이 400으로 거부). */
    private void requireUsableWarehouse(Long tenantId, Long warehouseId, String label) throws Exception {
        if (validWarehouse(warehouseId) == null) {
            return;
        }
        if (!salesDeliveryDAO.existsActiveWarehouse(referenceParams(tenantId, warehouseId))) {
            throw badRequest(label + ": 사용할 수 있는 출고 창고를 찾을 수 없습니다.");
        }
    }

    private Long validWarehouse(Long warehouseId) {
        if (warehouseId == null) {
            return null;
        }
        if (warehouseId.longValue() < 1L) {
            throw badRequest("출고 창고 ID는 1 이상의 값이어야 합니다.");
        }
        return warehouseId;
    }

    private List<StockUnitKeyVO> plannedKeys(List<PreparedDetail> details, List<StockLine> stock) {
        List<StockUnitKeyVO> keys = new ArrayList<StockUnitKeyVO>();
        for (int index = 0; index < details.size(); index++) {
            StockLine line = stock.get(index);
            for (SalesDeliveryLotRequestVO lot : line.lots) {
                keys.add(new StockUnitKeyVO(line.warehouseId, lot.getLocationCode(),
                        details.get(index).materialId, lot.getLotId()));
            }
        }
        return keys;
    }

    /**
     * 잠금 후 상세별 반영 여부를 판정한다. 부족한 상세는 통째로 미처리(부분 반영 없음).
     * 같은 품목·창고의 앞선 반영 상세가 쓰는 수량을 합쳐서 판정한다.
     * LOT 없음(동의는 검증 단계에서 확인) → PENDING, 충분 → APPLIED, LOT 있음 + 부족 → 동의 여부와 무관하게 409.
     * 동의(allowStockPending)는 납품 단위 플래그라 LOT를 보낸 상세까지 조용히 미처리로 바꾸지 않는다.
     */
    private void decideStock(Long tenantId, List<PreparedDetail> details, List<StockLine> stock,
            Long excludeDeliveryId) throws Exception {
        Map<String, List<SalesDeliveryLotRequestVO>> used = new HashMap<String, List<SalesDeliveryLotRequestVO>>();
        for (int index = 0; index < details.size(); index++) {
            StockLine line = stock.get(index);
            if (line.lots.isEmpty()) {
                line.status = STOCK_PENDING;
                continue;
            }
            Long materialId = details.get(index).materialId;
            String key = materialId + "|" + line.warehouseId;
            List<SalesDeliveryLotRequestVO> combined = new ArrayList<SalesDeliveryLotRequestVO>();
            if (used.containsKey(key)) {
                combined.addAll(used.get(key));
            }
            combined.addAll(line.lots);
            if (stockRecorder.hasEnough(tenantId, materialId, line.warehouseId, combined, excludeDeliveryId)) {
                line.status = STOCK_APPLIED;
                used.put(key, combined);
            } else {
                throw conflict(STOCK_CONFIRM_MARKER + (index + 1) + "행 품목의 재고가 부족합니다. "
                        + "재고 미처리로 저장하려면 확인 후 다시 저장해 주세요.");
            }
        }
    }

    private void reverseAppliedLots(Long tenantId, String userId, List<SalesDeliveryDetailVO> details,
            List<SalesDeliveryLotVO> lots) throws Exception {
        if (details == null || lots == null) {
            return;
        }
        Set<Long> applied = new HashSet<Long>();
        for (SalesDeliveryDetailVO detail : details) {
            if (STOCK_APPLIED.equals(detail.getStockStatus())) {
                applied.add(detail.getSalesDeliveryDetailId());
            }
        }
        for (SalesDeliveryLotVO lot : lots) {
            if (applied.contains(lot.getSalesDeliveryDetailId())) {
                stockRecorder.reverseLot(tenantId, userId, lot.getSalesDeliveryLotId());
            }
        }
    }

    private boolean hasAppliedStock(List<SalesDeliveryDetailVO> details) {
        for (SalesDeliveryDetailVO detail : details) {
            if (STOCK_APPLIED.equals(detail.getStockStatus())) {
                return true;
            }
        }
        return false;
    }

    /** 연동 이전 납품: 모든 상세가 NA(값 없음 포함). */
    private boolean isLegacyStock(List<SalesDeliveryDetailVO> details) {
        if (details.isEmpty()) {
            return false;
        }
        for (SalesDeliveryDetailVO detail : details) {
            if (detail.getStockStatus() != null && !STOCK_NA.equals(detail.getStockStatus())) {
                return false;
            }
        }
        return true;
    }

    /** 상세마다 LOT 배정 목록을 채운다(없으면 빈 목록). */
    private void attachLots(List<SalesDeliveryDetailVO> details, List<SalesDeliveryLotVO> lots) {
        if (details == null) {
            return;
        }
        Map<Long, List<SalesDeliveryLotVO>> grouped = new HashMap<Long, List<SalesDeliveryLotVO>>();
        if (lots != null) {
            for (SalesDeliveryLotVO lot : lots) {
                List<SalesDeliveryLotVO> group = grouped.get(lot.getSalesDeliveryDetailId());
                if (group == null) {
                    group = new ArrayList<SalesDeliveryLotVO>();
                    grouped.put(lot.getSalesDeliveryDetailId(), group);
                }
                group.add(lot);
            }
        }
        for (SalesDeliveryDetailVO detail : details) {
            List<SalesDeliveryLotVO> group = grouped.get(detail.getSalesDeliveryDetailId());
            detail.setLots(group == null ? new ArrayList<SalesDeliveryLotVO>() : group);
        }
    }

    private Set<Long> affectedOrderIds(List<PreparedDetail> details, List<SalesDeliveryDetailVO> oldDetails) {
        Set<Long> ids = new HashSet<Long>();
        for (PreparedDetail detail : details) {
            if (detail.salesOrderId != null) {
                ids.add(detail.salesOrderId);
            }
        }
        for (SalesDeliveryDetailVO detail : oldDetails) {
            if (detail.getSalesOrderId() != null) {
                ids.add(detail.getSalesOrderId());
            }
        }
        return ids;
    }

    private void adjustDeliveryShippedQty(Long tenantId, String userId, List<PreparedDetail> details,
            List<SalesDeliveryDetailVO> oldDetails) throws Exception {
        Map<Long, BigDecimal> newQuantities = new LinkedHashMap<Long, BigDecimal>();
        Map<Long, Long> newOrderIds = new HashMap<Long, Long>();
        for (PreparedDetail detail : details) {
            if (detail.salesOrderDetailId != null) {
                addQuantity(newQuantities, detail.salesOrderDetailId, detail.deliveryQty);
                newOrderIds.put(detail.salesOrderDetailId, detail.salesOrderId);
            }
        }
        Map<Long, BigDecimal> oldQuantities = linkedOrderQuantities(oldDetails);
        Map<Long, Long> oldOrderIds = new HashMap<Long, Long>();
        for (SalesDeliveryDetailVO detail : oldDetails) {
            if (detail.getSalesOrderDetailId() != null) {
                oldOrderIds.put(detail.getSalesOrderDetailId(), detail.getSalesOrderId());
            }
        }
        Set<Long> allDetailIds = new HashSet<Long>();
        allDetailIds.addAll(newQuantities.keySet());
        allDetailIds.addAll(oldQuantities.keySet());
        for (Long detailId : allDetailIds) {
            BigDecimal delta = valueOrZero(newQuantities.get(detailId))
                    .subtract(valueOrZero(oldQuantities.get(detailId)));
            Long salesOrderId = newOrderIds.containsKey(detailId)
                    ? newOrderIds.get(detailId) : oldOrderIds.get(detailId);
            if (delta.signum() != 0) {
                adjustShippedQty(tenantId, userId, salesOrderId, detailId, delta);
            }
        }
    }

    private void adjustShippedQty(Long tenantId, String userId, Long salesOrderId, Long salesOrderDetailId,
            BigDecimal delta) throws Exception {
        Map<String, Object> params = sourceDetailParams(tenantId, salesOrderId, salesOrderDetailId);
        params.put("deltaQty", delta);
        params.put("updatedBy", userId);
        if (salesDeliveryDAO.adjustShippedQty(params) != 1) {
            throw conflict("수주 잔량이 변경되었습니다. 다시 조회한 뒤 시도해 주세요.");
        }
    }

    private Map<Long, BigDecimal> linkedOrderQuantities(List<SalesDeliveryDetailVO> details) {
        Map<Long, BigDecimal> result = new LinkedHashMap<Long, BigDecimal>();
        for (SalesDeliveryDetailVO detail : details) {
            if (detail.getSalesOrderDetailId() != null) {
                addQuantity(result, detail.getSalesOrderDetailId(), detail.getDeliveryQty());
            }
        }
        return result;
    }

    private Map<Long, BigDecimal> linkedPlanQuantities(List<SalesDeliveryDetailVO> details) {
        Map<Long, BigDecimal> result = new LinkedHashMap<Long, BigDecimal>();
        for (SalesDeliveryDetailVO detail : details) {
            if (detail.getSalesDeliveryPlanDetailId() != null) {
                addQuantity(result, detail.getSalesDeliveryPlanDetailId(), detail.getDeliveryQty());
            }
        }
        return result;
    }

    private void adjustPlanDeliveredQty(Long tenantId, String userId, List<PreparedDetail> details,
            List<SalesDeliveryDetailVO> oldDetails) throws Exception {
        Map<Long, BigDecimal> newQuantities = new LinkedHashMap<Long, BigDecimal>();
        Map<Long, Long> sourceDetailIds = new HashMap<Long, Long>();
        Map<Long, Long> newOrderIds = new HashMap<Long, Long>();
        for (PreparedDetail detail : details) {
            if (detail.salesDeliveryPlanDetailId != null) {
                addQuantity(newQuantities, detail.salesDeliveryPlanDetailId, detail.deliveryQty);
                sourceDetailIds.put(detail.salesDeliveryPlanDetailId, detail.salesOrderDetailId);
                newOrderIds.put(detail.salesDeliveryPlanDetailId, detail.salesOrderId);
            }
        }
        Map<Long, BigDecimal> oldQuantities = linkedPlanQuantities(oldDetails);
        Map<Long, Long> oldDetailIds = new HashMap<Long, Long>();
        Map<Long, Long> oldOrderIds = new HashMap<Long, Long>();
        for (SalesDeliveryDetailVO detail : oldDetails) {
            if (detail.getSalesDeliveryPlanDetailId() != null) {
                oldDetailIds.put(detail.getSalesDeliveryPlanDetailId(), detail.getSalesOrderDetailId());
                oldOrderIds.put(detail.getSalesDeliveryPlanDetailId(), detail.getSalesOrderId());
            }
        }
        Set<Long> allPlanDetailIds = new HashSet<Long>();
        allPlanDetailIds.addAll(newQuantities.keySet());
        allPlanDetailIds.addAll(oldQuantities.keySet());
        for (Long planDetailId : allPlanDetailIds) {
            BigDecimal delta = valueOrZero(newQuantities.get(planDetailId))
                    .subtract(valueOrZero(oldQuantities.get(planDetailId)));
            Long salesOrderId = newOrderIds.containsKey(planDetailId)
                    ? newOrderIds.get(planDetailId) : oldOrderIds.get(planDetailId);
            Long salesOrderDetailId = sourceDetailIds.containsKey(planDetailId)
                    ? sourceDetailIds.get(planDetailId) : oldDetailIds.get(planDetailId);
            if (delta.signum() != 0) {
                adjustPlanDeliveredQty(tenantId, userId, salesOrderId, planDetailId, salesOrderDetailId, delta);
            }
        }
    }

    private void adjustPlanDeliveredQty(Long tenantId, String userId, Long salesOrderId,
            Long planDetailId, Long salesOrderDetailId, BigDecimal delta) throws Exception {
        Map<String, Object> params = orderParams(tenantId, salesOrderId);
        params.put("salesDeliveryPlanDetailId", planDetailId);
        params.put("salesOrderDetailId", salesOrderDetailId);
        params.put("deltaQty", delta);
        params.put("updatedBy", userId);
        if (salesDeliveryDAO.adjustPlanDeliveredQty(params) != 1) {
            throw conflict("출하계획 잔량이 변경되었습니다. 다시 조회한 뒤 시도해 주세요.");
        }
    }

    private void addQuantity(Map<Long, BigDecimal> quantities, Long key, BigDecimal value) {
        quantities.put(key, valueOrZero(quantities.get(key)).add(valueOrZero(value)));
    }

    private BigDecimal sumTotals(List<PreparedDetail> details, DecimalPolicy decimalPolicy) {
        BigDecimal total = ZERO;
        for (PreparedDetail detail : details) {
            total = total.add(detail.totalAmt);
        }
        return decimalPolicy.amount("deliveryTotal", total, "출하 총액");
    }

    private void validatePayload(SalesDeliveryRequestVO payload) {
        if (payload == null || payload.getDeliveryDt() == null
                || payload.getCustomerId() == null || payload.getCustomerId() < 1L
                || payload.getDetails() == null || payload.getDetails().isEmpty()) {
            throw badRequest("출하일자, 거래처 및 상세 품목을 입력해 주세요.");
        }
        if (!DIRECT.equals(payload.getDeliveryType()) && !ORDER.equals(payload.getDeliveryType())) {
            throw badRequest("출하구분은 DIRECT 또는 ORDER여야 합니다.");
        }
        if (DIRECT.equals(payload.getDeliveryType())) {
            if (payload.getSalesOrderId() != null) {
                throw badRequest("직출하에는 수주를 연결할 수 없습니다.");
            }
            for (SalesDeliveryDetailRequestVO detail : payload.getDetails()) {
                if (detail == null) {
                    throw badRequest("상세 품목을 입력해 주세요.");
                }
                if (detail.getSalesOrderId() != null || detail.getSalesOrderDetailId() != null
                        || detail.getSalesDeliveryPlanDetailId() != null) {
                    throw badRequest("직출하에는 수주 또는 출하계획 상세를 연결할 수 없습니다.");
                }
            }
        } else if (payload.getSalesOrderId() == null || payload.getSalesOrderId() < 1L) {
            throw badRequest("수주출하는 수주를 선택해야 합니다.");
        }
        Set<Long> planDetailIds = new HashSet<Long>();
        for (SalesDeliveryDetailRequestVO detail : payload.getDetails()) {
            if (detail == null) {
                throw badRequest("상세 품목을 입력해 주세요.");
            }
            if (detail.getSalesOrderId() != null && detail.getSalesOrderId() < 1L) {
                throw badRequest("상세행 수주 ID는 1 이상의 값이어야 합니다.");
            }
            if (ORDER.equals(payload.getDeliveryType())
                    && detail.getSalesDeliveryPlanDetailId() == null) {
                throw badRequest("수주출하는 출하계획 상세를 선택해야 합니다.");
            }
            if (detail.getSalesDeliveryPlanDetailId() != null
                    && !planDetailIds.add(detail.getSalesDeliveryPlanDetailId())) {
                throw badRequest("같은 출하계획 상세를 중복 등록할 수 없습니다.");
            }
        }
        validateText(payload.getDeliveryPlace(), 200, "출하장소");
        validateText(payload.getDeliveryMethod(), 50, "배송방법");
        validateText(payload.getRemark(), 500, "비고");
    }

    private void validateCustomer(Long tenantId, Long customerId) throws Exception {
        if (!salesDeliveryDAO.existsActiveCustomer(referenceParams(tenantId, customerId))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "사용 가능한 거래처를 찾을 수 없습니다.");
        }
    }

    private String generateDeliveryNo(Long tenantId, LocalDate deliveryDt) throws Exception {
        String dateKey = deliveryDt.toString().replace("-", "");
        Long sequence = idSequenceService.nextValue(
                DELIVERY_NO_GENERATOR_KEY, tenantId.toString(), dateKey);
        if (sequence == null || sequence.longValue() < 1L) {
            throw new IllegalStateException("출하번호를 생성할 수 없습니다.");
        }
        String number = String.format(Locale.ROOT, "SD-%s-%04d", dateKey, sequence);
        if (number.length() > 30) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "출하번호를 생성할 수 없습니다.");
        }
        return number;
    }

    private void validatePrincipal(Long tenantId, String userId) {
        validateTenant(tenantId);
        if (!StringUtils.hasText(userId)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private void validateDeliveryId(Long salesDeliveryId) {
        if (salesDeliveryId == null || salesDeliveryId.longValue() < 1L) {
            throw badRequest("출하 ID는 1 이상의 값이어야 합니다.");
        }
    }

    private void validateTenant(Long tenantId) {
        if (tenantId == null || tenantId.longValue() < 1L) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private void validateText(String value, int maxLength, String label) {
        if (value != null && value.trim().length() > maxLength) {
            throw badRequest(label + "은 " + maxLength + "자 이내로 입력해 주세요.");
        }
    }

    private String normalize(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private LocalDate parseDate(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException exception) {
            throw badRequest("출하일자를 YYYY-MM-DD 형식으로 입력해 주세요.");
        }
    }

    private LocalDate parseSourceSearchDate(String value, String label, boolean required) {
        String normalized = normalize(value);
        if (normalized == null) {
            if (required) {
                throw badRequest(label + " 기준일의 시작일과 종료일을 입력해 주세요.");
            }
            return null;
        }
        try {
            return LocalDate.parse(normalized);
        } catch (DateTimeParseException exception) {
            throw badRequest(label + "을 YYYY-MM-DD 형식으로 입력해 주세요.");
        }
    }

    /** 거래명세서가 발행되었거나 매출마감된 출하는 명세서/마감을 먼저 취소해야 수정·삭제할 수 있다. */
    private void requireNoStatementOrClosing(Map<String, Object> params) throws Exception {
        if (salesDeliveryDAO.countStatementedOrClosedDetails(params) > 0) {
            throw conflict("거래명세서가 발행되었거나 매출마감된 출하는 수정/삭제할 수 없습니다. 명세서를 먼저 삭제해 주세요.");
        }
    }

    private boolean isCancelledOrder(String status) {
        return status == null || status.contains("취소");
    }

    private boolean isClosedOrder(String status) {
        return status == null || status.contains("취소")
                || "출하완료".equals(status) || "완료".equals(status);
    }

    private boolean same(Object left, Object right) {
        return left == null ? right == null : left.equals(right);
    }

    private Map<String, Object> deliveryParams(Long tenantId, Long salesDeliveryId) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("salesDeliveryId", salesDeliveryId);
        return params;
    }

    private Map<String, Object> orderParams(Long tenantId, Long salesOrderId) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("salesOrderId", salesOrderId);
        return params;
    }

    private Map<String, Object> referenceParams(Long tenantId, Long id) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("id", id);
        return params;
    }

    private Map<String, Object> sourceDetailParams(Long tenantId, Long salesOrderId,
            Long salesOrderDetailId) {
        Map<String, Object> params = orderParams(tenantId, salesOrderId);
        params.put("salesOrderDetailId", salesOrderDetailId);
        return params;
    }

    private Long sourceOrderId(SalesDeliveryDetailRequestVO detail, SalesDeliveryRequestVO payload) {
        return detail.getSalesOrderId() == null ? payload.getSalesOrderId() : detail.getSalesOrderId();
    }

    private BigDecimal valueOrZero(BigDecimal value) {
        return value == null ? ZERO : value;
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private ResponseStatusException deliveryNotFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "출하 정보를 찾을 수 없습니다.");
    }

    /** 상세 1행의 재고 판정: 창고, 정규화된 LOT 배정, 판정 상태(APPLIED/PENDING). */
    private static final class StockLine {
        private final Long warehouseId;
        private List<SalesDeliveryLotRequestVO> lots;
        private String status;

        private StockLine(Long warehouseId, List<SalesDeliveryLotRequestVO> lots) {
            this.warehouseId = warehouseId;
            this.lots = lots;
        }
    }

    /** 수불 기록에 필요한 납품 문서 정보. postingDt는 저장 시 납품일, 재고 처리 시 처리일(오늘). */
    private static final class DeliveryRef {
        private final Long tenantId;
        private final String userId;
        private final Long deliveryId;
        private final String deliveryNo;
        private final LocalDate postingDt;

        private DeliveryRef(Long tenantId, String userId, Long deliveryId, String deliveryNo, LocalDate postingDt) {
            this.tenantId = tenantId;
            this.userId = userId;
            this.deliveryId = deliveryId;
            this.deliveryNo = deliveryNo;
            this.postingDt = postingDt;
        }
    }

    private static final class PreparedDetail {
        /** 재고 처리(processStock) 대상일 때 저장된 상세 ID. 저장 전 상세는 null. */
        private final Long savedDetailId;
        private final Long materialId;
        private final Long salesOrderId;
        private final Long salesOrderDetailId;
        private final Long salesDeliveryPlanDetailId;
        private final BigDecimal deliveryQty;
        private final BigDecimal unitPrice;
        private final BigDecimal supplyAmt;
        private final BigDecimal vatAmt;
        private final BigDecimal totalAmt;

        private PreparedDetail(Long materialId, Long salesOrderId, Long salesOrderDetailId,
                Long salesDeliveryPlanDetailId, BigDecimal deliveryQty,
                BigDecimal unitPrice, BigDecimal supplyAmt, BigDecimal vatAmt, BigDecimal totalAmt) {
            this.savedDetailId = null;
            this.materialId = materialId;
            this.salesOrderId = salesOrderId;
            this.salesOrderDetailId = salesOrderDetailId;
            this.salesDeliveryPlanDetailId = salesDeliveryPlanDetailId;
            this.deliveryQty = deliveryQty;
            this.unitPrice = unitPrice;
            this.supplyAmt = supplyAmt;
            this.vatAmt = vatAmt;
            this.totalAmt = totalAmt;
        }

        /** 저장된 상세(재고 처리 대상). 수량·금액은 저장값을 쓰고 바꾸지 않는다. */
        private PreparedDetail(Long savedDetailId, Long materialId, BigDecimal deliveryQty) {
            this.savedDetailId = savedDetailId;
            this.materialId = materialId;
            this.salesOrderId = null;
            this.salesOrderDetailId = null;
            this.salesDeliveryPlanDetailId = null;
            this.deliveryQty = deliveryQty;
            this.unitPrice = null;
            this.supplyAmt = null;
            this.vatAmt = null;
            this.totalAmt = null;
        }
    }
}
