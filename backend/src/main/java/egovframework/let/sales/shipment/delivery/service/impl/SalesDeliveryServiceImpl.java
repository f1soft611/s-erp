package egovframework.let.sales.shipment.delivery.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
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
import egovframework.let.sales.shipment.delivery.service.impl.SalesDeliveryStockCoordinator.DeliveryRef;
import egovframework.let.sales.shipment.delivery.service.impl.SalesDeliveryStockCoordinator.StockLine;
import egovframework.let.sales.shipment.delivery.service.impl.SalesDeliveryStockCoordinator.StockTarget;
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
    private static final String STOCK_NA = SalesDeliveryStockCoordinator.STOCK_NA;
    private static final String STOCK_APPLIED = SalesDeliveryStockCoordinator.STOCK_APPLIED;
    /** 재고 부족 409 응답 접두어(별칭). 값은 {@link SalesDeliveryStockCoordinator#STOCK_CONFIRM_MARKER}. */
    static final String STOCK_CONFIRM_MARKER = SalesDeliveryStockCoordinator.STOCK_CONFIRM_MARKER;

    private final SalesDeliveryDAO salesDeliveryDAO;
    private final IdSequenceService idSequenceService;
    private final SalesDeliveryPlanService planService;
    private final SystemPolicyService systemPolicyService;
    private final SalesStatementServiceImpl statementService;
    private final SystemChangeHistoryService history;
    private final SalesLineStatusService lineStatus;
    /** 재고 단계(검증·잠금·판정·기록·반대분개). 이 서비스 트랜잭션에 참여한다. */
    private final SalesDeliveryStockCoordinator stockCoordinator;

    public SalesDeliveryServiceImpl(SalesDeliveryDAO salesDeliveryDAO, IdSequenceService idSequenceService,
            SalesDeliveryPlanService planService, SystemPolicyService systemPolicyService,
            SalesStatementServiceImpl statementService, SystemChangeHistoryService history,
            SalesLineStatusService lineStatus, SalesDeliveryStockCoordinator stockCoordinator) {
        this.salesDeliveryDAO = salesDeliveryDAO;
        this.idSequenceService = idSequenceService;
        this.planService = planService;
        this.systemPolicyService = systemPolicyService;
        this.statementService = statementService;
        this.history = history;
        this.lineStatus = lineStatus;
        this.stockCoordinator = stockCoordinator;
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
        List<StockTarget> targets = stockTargets(details);
        List<StockLine> stock = stockCoordinator.validateStockLines(tenantId, payload, targets, decimalPolicy, null, false);
        stockCoordinator.lockAndDecideCreate(tenantId, targets, stock);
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
                payload.getDeliveryType(), details, stock, null);
        adjustDeliveryShippedQty(tenantId, userId, details, Collections.<SalesDeliveryDetailVO>emptyList());
        adjustPlanDeliveredQty(tenantId, userId, details, Collections.<SalesDeliveryDetailVO>emptyList());
        if ("AUTO".equals(systemPolicyService.getStatementIssueMode(tenantId))) {
            // 같은 트랜잭션에서 발행하므로 명세서 실패 시 출하 저장도 함께 롤백된다.
            statementService.createAutoIssued(tenantId, userId, deliveryId, payload.getDeliveryDt().toString(),
                    "출하등록 자동 발행");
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
        stockCoordinator.attachLots(details, salesDeliveryDAO.selectDeliveryLots(deliveryParams(tenantId, salesDeliveryId)));
        delivery.setDetails(details);
        delivery.setWriter(userId.equals(delivery.getCreatedBy()));
        applyStatementDeleteInfo(tenantId, salesDeliveryId, delivery);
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
        stockCoordinator.attachLots(oldDetails, oldLots);
        before.setDetails(oldDetails);
        DecimalPolicy decimalPolicy = DecimalPolicy.forModule("SALES", systemPolicyService.getGridDecimals(tenantId),
                DecimalColumnContract.forDocument("sales.delivery"));
        decimalPolicy.verifySnapshot(payload.getDecimalPolicy());
        decimalPolicy.verifyColumnContract(payload.getDecimalColumns());
        List<PreparedDetail> details = prepareDetails(
                tenantId, payload, sourceOrders, linkedPlanQuantities(oldDetails), linkedOrderQuantities(oldDetails), decimalPolicy);
        BigDecimal total = sumTotals(details, decimalPolicy);
        // 요청 상세를 저장된 상세 ID로 맞춘다(사양서 20261210_001 1.3). 잘못된 ID는 쓰기 전에 400.
        // matched[i] = 제자리 UPDATE할 기존 상세(null이면 신규), removed = 어떤 요청과도 맞춰지지 않은 기존 상세.
        List<SalesDeliveryDetailVO> removed = new ArrayList<SalesDeliveryDetailVO>();
        List<SalesDeliveryDetailVO> matched = matchDetails(oldDetails, payload, details, removed);
        // 연동 이전 납품(모든 상세 NA)은 NA를 유지하고 재고를 건드리지 않는다(요청의 창고·LOT는 무시).
        boolean legacy = stockCoordinator.isLegacyStock(oldDetails);
        List<StockLine> stock = null;
        if (!legacy) {
            boolean dateChanged = !payload.getDeliveryDt().equals(before.getDeliveryDt());
            List<StockTarget> targets = stockTargets(details);
            stock = stockCoordinator.validateStockLines(tenantId, payload, targets, decimalPolicy, matched, dateChanged);
            // 재고 작업이 있을 때만 정렬 잠금, 보존 LOT를 누적 사용량에 먼저 넣고 판정한다(사양서 1.5).
            stockCoordinator.lockAndDecideUpdate(tenantId, salesDeliveryId, targets, stock, matched, removed);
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
            // 변경·삭제 상세의 반영 완료 LOT 수불만 반대분개(재고 복원)한다. 보존 행과 미처리 상세는 되돌릴 수불이 없다.
            stockCoordinator.reverseLeaving(tenantId, userId, matched, removed, stock, oldLots);
        }
        removeOldRows(params, matched, removed, stock);
        persistDetails(new DeliveryRef(tenantId, userId, salesDeliveryId, before.getDeliveryNo(),
                payload.getDeliveryDt()), payload.getDeliveryType(), details, stock, matched);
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
        deleteAutoIssuedStatementsOrReject(tenantId, userId, salesDeliveryId, params);
        SalesDeliveryVO before = salesDeliveryDAO.selectDelivery(params);
        if (before == null) {
            throw deliveryNotFound();
        }
        List<SalesDeliveryDetailVO> details = salesDeliveryDAO.selectDeliveryDetails(params);
        List<SalesDeliveryLotVO> lots = salesDeliveryDAO.selectDeliveryLots(params);
        stockCoordinator.attachLots(details, lots);
        before.setDetails(details == null ? Collections.<SalesDeliveryDetailVO>emptyList() : details);
        // 교착 방지: 되돌릴 현재고 행을 정렬 순서로 먼저 잠근 뒤 반영 완료 LOT만 반대분개한다(원 수불일 마감 검사 포함).
        stockCoordinator.reverseForDelete(tenantId, userId, salesDeliveryId, details, lots);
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
        stockCoordinator.attachLots(current, salesDeliveryDAO.selectDeliveryLots(params));
        before.setDetails(current);
        DecimalPolicy decimalPolicy = DecimalPolicy.forModule("SALES", systemPolicyService.getGridDecimals(tenantId),
                DecimalColumnContract.forDocument("sales.delivery"));
        // 상세 검증 → 잠금 → 판정(부족 409) → 상세 재고 컬럼 갱신 → LOT 행·수불 기록(수불 일자 = today()).
        stockCoordinator.processPending(tenantId, userId, salesDeliveryId, before.getDeliveryNo(), current, payload,
                decimalPolicy, this::today);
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
     * @param matched 수정 시 요청 순서별 제자리 UPDATE할 기존 상세(null 요소·목록은 신규 INSERT). 보존 행은 재고를 건드리지 않는다.
     */
    private void persistDetails(DeliveryRef ref, String deliveryType, List<PreparedDetail> details,
            List<StockLine> stock, List<SalesDeliveryDetailVO> matched) throws Exception {
        int lineNo = 1;
        for (int index = 0; index < details.size(); index++) {
            PreparedDetail detail = details.get(index);
            StockLine line = stock == null ? null : stock.get(index);
            SalesDeliveryDetailVO old = matched == null ? null : matched.get(index);
            if (old != null) {
                updateMatchedDetail(ref, old.getSalesDeliveryDetailId(), lineNo++, detail, line);
                if (line != null && !line.kept && STOCK_APPLIED.equals(line.status)) {
                    stockCoordinator.recordLots(ref, old.getSalesDeliveryDetailId(), detail.materialId, line);
                }
                continue;
            }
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
                stockCoordinator.recordLots(ref, savedId, detail.materialId, line);
            }
        }
    }

    /**
     * 맞춘 상세를 제자리 갱신한다. 보존 행(kept)은 재고 컬럼(창고·상태·처리일시)을 그대로 두고,
     * 변경 행은 LOT 행을 먼저 지웠으므로 창고·상태를 바꾸고 처리일시를 비운다(복합 FK 충돌 없음).
     */
    private void updateMatchedDetail(DeliveryRef ref, Long detailId, int lineNo, PreparedDetail detail,
            StockLine line) throws Exception {
        Map<String, Object> params = deliveryParams(ref.tenantId, ref.deliveryId);
        params.put("salesDeliveryDetailId", detailId);
        params.put("lineNo", lineNo);
        params.put("materialId", detail.materialId);
        params.put("deliveryQty", detail.deliveryQty);
        params.put("unitPrice", detail.unitPrice);
        params.put("supplyAmt", detail.supplyAmt);
        params.put("vatAmt", detail.vatAmt);
        params.put("totalAmt", detail.totalAmt);
        if (salesDeliveryDAO.updateDeliveryDetail(params) != 1) {
            throw conflict("출하 상세가 변경되었습니다. 다시 조회해 주세요.");
        }
        if (line == null || line.kept) {
            return;
        }
        Map<String, Object> stockParams = deliveryParams(ref.tenantId, ref.deliveryId);
        stockParams.put("salesDeliveryDetailId", detailId);
        stockParams.put("warehouseId", line.warehouseId);
        stockParams.put("stockStatus", line.status);
        stockParams.put("processedAt", null);
        stockParams.put("processedBy", null);
        if (salesDeliveryDAO.updateDetailStock(stockParams) != 1) {
            throw conflict("출하 상세가 변경되었습니다. 다시 조회해 주세요.");
        }
    }

    // ---- 수정 저장의 행 맞춤 (사양서 20261210_001 1절) ----

    /**
     * 요청 상세를 저장된 상세와 맞춘다. ID 없음 → 신규, 이 납품에 없는 ID·요청 안 중복 → 400,
     * 원천 연결(수주·수주 상세·계획 상세)이 다르면 기존 행 삭제 + 신규, 그 외 맞춤.
     * @param removed 어떤 요청과도 맞춰지지 않은 기존 상세를 채운다(저장 순서).
     * @return 요청 순서별 맞춘 기존 상세(신규는 null)
     */
    private List<SalesDeliveryDetailVO> matchDetails(List<SalesDeliveryDetailVO> oldDetails,
            SalesDeliveryRequestVO payload, List<PreparedDetail> details, List<SalesDeliveryDetailVO> removed) {
        Map<Long, SalesDeliveryDetailVO> byId = new HashMap<Long, SalesDeliveryDetailVO>();
        for (SalesDeliveryDetailVO old : oldDetails) {
            byId.put(old.getSalesDeliveryDetailId(), old);
        }
        Set<Long> seen = new HashSet<Long>();
        Set<Long> kept = new HashSet<Long>();
        List<SalesDeliveryDetailVO> matched = new ArrayList<SalesDeliveryDetailVO>();
        for (int index = 0; index < details.size(); index++) {
            Long detailId = payload.getDetails().get(index).getSalesDeliveryDetailId();
            if (detailId == null) {
                matched.add(null);
                continue;
            }
            SalesDeliveryDetailVO old = byId.get(detailId);
            if (old == null || !seen.add(detailId)) {
                throw badRequest((index + 1) + "행 출하 상세가 올바르지 않습니다. 다시 조회해 주세요.");
            }
            PreparedDetail detail = details.get(index);
            boolean sameSource = same(old.getSalesOrderId(), detail.salesOrderId)
                    && same(old.getSalesOrderDetailId(), detail.salesOrderDetailId)
                    && same(old.getSalesDeliveryPlanDetailId(), detail.salesDeliveryPlanDetailId);
            matched.add(sameSource ? old : null);
            if (sameSource) {
                kept.add(detailId);
            }
        }
        for (SalesDeliveryDetailVO old : oldDetails) {
            if (!kept.contains(old.getSalesDeliveryDetailId())) {
                removed.add(old);
            }
        }
        return matched;
    }

    /**
     * 기존 LOT·상세 행을 정리하고 남은 상세의 line_no를 비켜 둔다(사양서 1.6 4~5단계).
     * 맞춘 행이 없으면(상세 ID를 보내지 않은 요청 포함) 이전처럼 납품 전체 LOT·상세를 지운다.
     */
    private void removeOldRows(Map<String, Object> params, List<SalesDeliveryDetailVO> matched,
            List<SalesDeliveryDetailVO> removed, List<StockLine> stock) throws Exception {
        List<Long> lotOwners = new ArrayList<Long>();
        boolean anyMatched = false;
        for (int index = 0; index < matched.size(); index++) {
            SalesDeliveryDetailVO old = matched.get(index);
            if (old == null) {
                continue;
            }
            anyMatched = true;
            boolean kept = stock != null && stock.get(index).kept;
            if (!kept && old.getLots() != null && !old.getLots().isEmpty()) {
                lotOwners.add(old.getSalesDeliveryDetailId());
            }
        }
        if (!anyMatched) {
            salesDeliveryDAO.deleteDeliveryLots(params);
            salesDeliveryDAO.deleteDeliveryDetails(params);
            return;
        }
        List<Long> removedIds = new ArrayList<Long>();
        for (SalesDeliveryDetailVO old : removed) {
            removedIds.add(old.getSalesDeliveryDetailId());
            if (old.getLots() != null && !old.getLots().isEmpty()) {
                lotOwners.add(old.getSalesDeliveryDetailId());
            }
        }
        // LOT 행은 상세와 복합 FK로 묶이므로 상세 삭제·창고 변경보다 먼저 지운다.
        if (!lotOwners.isEmpty()) {
            Map<String, Object> lotParams = new HashMap<String, Object>(params);
            lotParams.put("detailIds", lotOwners);
            salesDeliveryDAO.deleteDeliveryLotsByDetailIds(lotParams);
        }
        if (!removedIds.isEmpty()) {
            Map<String, Object> detailParams = new HashMap<String, Object>(params);
            detailParams.put("detailIds", removedIds);
            salesDeliveryDAO.deleteDeliveryDetailsByIds(detailParams);
        }
        // 비지연 UNIQUE(sales_delivery_id, line_no): 남은 행을 모두 +100000으로 비킨 뒤 1..n으로 다시 매긴다.
        salesDeliveryDAO.shiftDetailLineNos(params);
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

    /**
     * 삭제 가드: 매출마감 상세가 있으면 거절하고, 자동 발행(이 출하만 담은) 명세서는 같은 트랜잭션에서 함께 삭제한다.
     * 수동 발행이거나 다른 출하와 묶인 명세서가 남으면 거절한다.
     */
    private void deleteAutoIssuedStatementsOrReject(Long tenantId, String userId, Long salesDeliveryId,
            Map<String, Object> params) throws Exception {
        if (salesDeliveryDAO.countClosedDetails(params) > 0) {
            throw conflict("매출마감된 출하는 삭제할 수 없습니다. 마감을 먼저 취소해 주세요.");
        }
        statementService.deleteAutoIssuedByDelivery(tenantId, userId, salesDeliveryId);
        if (salesDeliveryDAO.countStatementedOrClosedDetails(params) > 0) {
            throw conflict("수동 발행했거나 다른 출하와 함께 발행된 거래명세서가 있어 삭제할 수 없습니다. 명세서를 먼저 삭제해 주세요.");
        }
    }

    /** 화면 안내용: 삭제 시 함께 삭제될 자동 발행 명세서 번호와, 삭제를 막는 명세서가 남아 있는지. */
    private void applyStatementDeleteInfo(Long tenantId, Long salesDeliveryId, SalesDeliveryVO delivery)
            throws Exception {
        List<String> autoNos = new ArrayList<String>();
        boolean blocks = false;
        List<Map<String, Object>> statements = statementService.listByDelivery(tenantId, salesDeliveryId);
        if (statements != null) {
            for (Map<String, Object> statement : statements) {
                if (SalesStatementServiceImpl.isCascadeDeletable(statement)) {
                    autoNos.add(String.valueOf(statement.get("statementNo")));
                } else {
                    blocks = true;
                }
            }
        }
        delivery.setAutoStatementNos(autoNos);
        delivery.setStatementBlocksDelete(blocks);
    }

    /** 거래명세서가 발행되었거나 매출마감된 출하는 명세서/마감을 먼저 취소해야 수정할 수 있다. */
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

    /** 재고 단계에 넘길 상세 값(품목·수량). 저장 전 상세라 저장 ID는 null. */
    private List<StockTarget> stockTargets(List<PreparedDetail> details) {
        List<StockTarget> targets = new ArrayList<StockTarget>();
        for (PreparedDetail detail : details) {
            targets.add(new StockTarget(null, detail.materialId, detail.deliveryQty));
        }
        return targets;
    }

    private static final class PreparedDetail {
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
    }
}
