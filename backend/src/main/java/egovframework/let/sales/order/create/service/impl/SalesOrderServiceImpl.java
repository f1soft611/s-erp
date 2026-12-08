package egovframework.let.sales.order.create.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.sales.common.service.SalesAmountCalculator;
import egovframework.let.sales.order.create.domain.model.SalesOrderCreateRequestVO;
import egovframework.let.sales.order.create.domain.model.SalesOrderDetailCreateRequestVO;
import egovframework.let.sales.order.create.domain.model.SalesOrderDetailVO;
import egovframework.let.sales.order.create.domain.model.SalesOrderVO;
import egovframework.let.sales.order.create.domain.model.SalesUnitPriceVO;
import egovframework.let.co.master.itempartnerprice.domain.model.ItemPriceLookupVO;
import egovframework.let.co.master.itempartnerprice.service.ItemPriceLookupService;
import egovframework.let.sales.order.create.domain.repository.SalesOrderDAO;
import egovframework.let.sales.order.create.service.SalesOrderService;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanDetailRequestVO;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanRequestVO;
import egovframework.let.sales.shipment.deliveryplan.service.SalesDeliveryPlanService;
import egovframework.let.sales.order.status.service.SalesLineStatusService;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;
import egovframework.com.cmm.DecimalPolicy;
import egovframework.com.cmm.DecimalColumnContract;

/**
 * 수주 등록 검증, 계산, 채번 및 저장을 처리하는 서비스 구현 클래스.
 *
 * @author S-ERP
 * @since 2026.10.27
 * @version 1.0
 */
@Service("salesOrderService")
public class SalesOrderServiceImpl extends EgovAbstractServiceImpl implements SalesOrderService {
    private static final String ORDER_NO_GENERATOR_KEY = "SALES_ORDER_NO";
    private static final String EDITABLE_STATUS = "수주등록";
    private static final BigDecimal ZERO = new BigDecimal("0.00");
    private static final int ORDER_NO_MAX_LENGTH = 30;

    private final SalesOrderDAO salesOrderDAO;
    private final IdSequenceService idSequenceService;
    private final SalesDeliveryPlanService salesDeliveryPlanService;
    private final SystemPolicyService systemPolicyService;
    private final SystemChangeHistoryService changeHistory;
    private final SalesLineStatusService lineStatus;
    private final ItemPriceLookupService priceLookupService;

    public SalesOrderServiceImpl(SalesOrderDAO salesOrderDAO, IdSequenceService idSequenceService,
            SalesDeliveryPlanService salesDeliveryPlanService, SystemPolicyService systemPolicyService,
            SystemChangeHistoryService changeHistory, SalesLineStatusService lineStatus,
            ItemPriceLookupService priceLookupService) {
        this.salesOrderDAO = salesOrderDAO;
        this.idSequenceService = idSequenceService;
        this.salesDeliveryPlanService = salesDeliveryPlanService;
        this.systemPolicyService = systemPolicyService;
        this.changeHistory = changeHistory;
        this.lineStatus = lineStatus;
        this.priceLookupService = priceLookupService;
    }

    /**
     * 테넌트 소유 거래처와 품목을 확인한 후 수주 헤더와 상세를 원자적으로 저장한다.
     *
     * @param tenantId 인증된 사용자의 테넌트 ID
     * @param userId 인증된 사용자의 ID
     * @param payload 수주 등록 요청
     * @return 저장된 수주 정보
     * @throws Exception 검증, 채번 또는 저장 중 발생한 예외
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public SalesOrderVO createOrder(Long tenantId, String userId, SalesOrderCreateRequestVO payload)
            throws Exception {
        validatePrincipal(tenantId, userId);
        validatePayload(payload);
        validateCustomer(tenantId, payload.getCustomerId());
        validateDestinationAndBilling(tenantId, payload);
        TaxSettings tax = resolveTaxSettings(tenantId, payload);
        validateHeaderCodes(tenantId, payload);
        String deliveryPlanMode = salesDeliveryPlanService.lockModeForPlanCreation(tenantId);

        DecimalPolicy decimalPolicy = DecimalPolicy.forModule("SALES", systemPolicyService.getGridDecimals(tenantId),
                DecimalColumnContract.forDocument("sales.order"));
        decimalPolicy.verifySnapshot(payload.getDecimalPolicy());
        decimalPolicy.verifyColumnContract(payload.getDecimalColumns());
        List<PreparedDetail> preparedDetails = prepareDetails(tenantId, payload, decimalPolicy, tax);
        BigDecimal headerTotal = sumTotals(preparedDetails, decimalPolicy);

        String orderNo = generateOrderNo(tenantId, payload.getOrderDt());
        Map<String, Object> headerParams = new HashMap<>();
        headerParams.put("tenantId", tenantId);
        headerParams.put("orderNo", orderNo);
        headerParams.put("orderDt", payload.getOrderDt());
        headerParams.put("customerId", payload.getCustomerId());
        headerParams.put("salesDestinationId", payload.getSalesDestinationId());
        headerParams.put("billingCustomerId", payload.getBillingCustomerId());
        headerParams.put("quotNo", normalize(payload.getQuotNo()));
        headerParams.put("deliveryDt", payload.getDeliveryDt());
        headerParams.put("deliveryPlace", normalize(payload.getDeliveryPlace()));
        headerParams.put("deliveryMethod", normalize(payload.getDeliveryMethod()));
        headerParams.put("receiptMethod", normalize(payload.getReceiptMethod()));
        headerParams.put("orderType", normalize(payload.getOrderType()));
        headerParams.put("taxType", tax.taxType);
        headerParams.put("vatIncludedAt", tax.vatIncludedAt());
        headerParams.put("status", "수주등록");
        headerParams.put("totalAmt", headerTotal);
        headerParams.put("remark", normalize(payload.getRemark()));
        headerParams.put("createdBy", userId);

        Long salesOrderId = salesOrderDAO.insertOrderHeader(headerParams);
        if (salesOrderId == null || salesOrderId < 1L) {
            throw new IllegalStateException("수주 헤더 저장에 실패했습니다.");
        }

        List<SalesOrderDetailVO> savedDetails = new ArrayList<>();
        int lineNo = 1;
        for (PreparedDetail prepared : preparedDetails) {
            SalesOrderDetailVO savedDetail = persistDetail(
                    salesOrderId, tenantId, lineNo++, prepared);
            savedDetails.add(savedDetail);
        }
        if ("AUTO".equals(deliveryPlanMode)) {
            SalesDeliveryPlanRequestVO planRequest = new SalesDeliveryPlanRequestVO();
            List<SalesDeliveryPlanDetailRequestVO> planDetails =
                    new ArrayList<SalesDeliveryPlanDetailRequestVO>();
            for (SalesOrderDetailVO savedDetail : savedDetails) {
                SalesDeliveryPlanDetailRequestVO planDetail = new SalesDeliveryPlanDetailRequestVO();
                planDetail.setSalesOrderId(salesOrderId);
                planDetail.setSalesOrderDetailId(savedDetail.getSalesOrderDetailId());
                planDetail.setPlanDt(savedDetail.getDeliveryDt() == null
                        ? payload.getDeliveryDt() : savedDetail.getDeliveryDt());
                planDetail.setPlannedQty(savedDetail.getOrderQty());
                planDetails.add(planDetail);
            }
            planRequest.setDetails(planDetails);
            planRequest.setDecimalColumns(DecimalColumnContract.forDocument("sales.deliveryPlan"));
            salesDeliveryPlanService.createAutomaticPlan(tenantId, userId, planRequest);
        }

        SalesOrderVO saved = new SalesOrderVO();
        saved.setSalesOrderId(salesOrderId);
        saved.setTenantId(tenantId);
        saved.setOrderNo(orderNo);
        saved.setOrderDt(payload.getOrderDt());
        saved.setCustomerId(payload.getCustomerId());
        saved.setSalesDestinationId(payload.getSalesDestinationId());
        saved.setBillingCustomerId(payload.getBillingCustomerId());
        saved.setQuotNo(normalize(payload.getQuotNo()));
        saved.setDeliveryDt(payload.getDeliveryDt());
        saved.setDeliveryPlace(normalize(payload.getDeliveryPlace()));
        saved.setDeliveryMethod(normalize(payload.getDeliveryMethod()));
        saved.setReceiptMethod(normalize(payload.getReceiptMethod()));
        saved.setOrderType(normalize(payload.getOrderType()));
        saved.setTaxType(tax.taxType);
        saved.setVatIncludedAt(tax.vatIncludedAt());
        saved.setStatus("수주등록");
        saved.setTotalAmt(headerTotal);
        saved.setRemark(normalize(payload.getRemark()));
        saved.setDetails(savedDetails);
        // 업무 변경 이력(실패해도 예외를 던지지 않음). 쓰기가 모두 끝난 뒤 마지막에 기록한다.
        changeHistory.recordCreateWithSnapshot(ChangeDoc.SALES_ORDER, tenantId, userId, salesOrderId, orderNo,
                () -> getOrder(tenantId, userId, salesOrderId));
        return saved;
    }

    /**
     * 테넌트 범위에서 사용 중인 수주 헤더와 상세를 조회하고 작성자 여부를 설정한다.
     *
     * @param tenantId 인증된 사용자의 테넌트 ID
     * @param userId 인증된 사용자의 ID (작성자 여부 판단)
     * @param salesOrderId 수주 ID
     * @return 거래처/품목 코드와 명, 작성자 정보를 포함한 수주 정보
     * @throws Exception 조회 중 발생한 예외 (없으면 404)
     */
    @Override
    public SalesOrderVO getOrder(Long tenantId, String userId, Long salesOrderId) throws Exception {
        SalesOrderVO order = findOrder(tenantId, salesOrderId);
        order.setDetails(salesOrderDAO.selectOrderDetails(orderParams(tenantId, salesOrderId)));
        order.setWriter(userId != null && userId.equals(order.getCreatedBy()));
        return order;
    }

    /**
     * 수정 가능한 수주의 헤더를 갱신하고 상세를 요청 순서대로 재등록한다.
     * 수주번호는 변경하지 않으며, 출하 전 수주등록 상태에서만 허용한다.
     *
     * @param tenantId 인증된 사용자의 테넌트 ID
     * @param userId 인증된 사용자의 ID
     * @param salesOrderId 수주 ID
     * @param payload 수주 수정 요청
     * @return 재조회한 수주 정보
     * @throws Exception 검증 또는 저장 중 발생한 예외
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public SalesOrderVO updateOrder(Long tenantId, String userId, Long salesOrderId,
            SalesOrderCreateRequestVO payload) throws Exception {
        validatePrincipal(tenantId, userId);
        validatePayload(payload);
        requireEditable(tenantId, salesOrderId);
        validateCustomer(tenantId, payload.getCustomerId());
        validateDestinationAndBilling(tenantId, payload);
        TaxSettings tax = resolveTaxSettings(tenantId, payload);

        DecimalPolicy decimalPolicy = DecimalPolicy.forModule("SALES", systemPolicyService.getGridDecimals(tenantId),
                DecimalColumnContract.forDocument("sales.order"));
        decimalPolicy.verifySnapshot(payload.getDecimalPolicy());
        decimalPolicy.verifyColumnContract(payload.getDecimalColumns());
        List<PreparedDetail> preparedDetails = prepareDetails(tenantId, payload, decimalPolicy, tax);
        List<SalesOrderDetailVO> existingDetails =
                salesOrderDAO.selectOrderDetails(orderParams(tenantId, salesOrderId));
        // 변경 이력의 변경 전 스냅샷: 쓰기 전에, 재조회 결과(getOrder)와 같은 모양(헤더+상세)으로 읽어 둔다.
        SalesOrderVO beforeSnapshot = salesOrderDAO.selectOrder(orderParams(tenantId, salesOrderId));
        if (beforeSnapshot != null) {
            beforeSnapshot.setDetails(new ArrayList<SalesOrderDetailVO>(existingDetails));
        }
        String planMode = salesDeliveryPlanService.getMode(tenantId);
        boolean allowExcess = "WARN".equals(salesDeliveryPlanService.getOverDeliveryPolicy(tenantId));
        requireTaxSettingUnchanged(tenantId, salesOrderId, tax, beforeSnapshot, existingDetails, planMode);
        Map<Integer, SalesOrderDetailVO> existingByLine = new HashMap<Integer, SalesOrderDetailVO>();
        for (SalesOrderDetailVO detail : existingDetails) {
            existingByLine.put(detail.getLineNo(), detail);
        }
        List<Long> retainedDetailIds = new ArrayList<Long>();
        List<SalesOrderDetailVO> existingLines = new ArrayList<SalesOrderDetailVO>();
        for (int index = 0; index < preparedDetails.size(); index++) {
            int lineNo = index + 1;
            PreparedDetail prepared = preparedDetails.get(index);
            SalesOrderDetailVO existing = existingByLine.get(lineNo);
            existingLines.add(existing);
            if (existing == null) {
                retainedDetailIds.add(null);
                continue;
            }
            int detailReferences = salesOrderDAO.countOrderDetailReferences(
                    orderDetailParams(tenantId, salesOrderId, existing.getSalesOrderDetailId()));
            int deliveryReferences = salesOrderDAO.countOrderDeliveryReferences(
                    orderDetailParams(tenantId, salesOrderId, existing.getSalesOrderDetailId()));
            if (!existing.getMaterialId().equals(prepared.materialId)
                    && (detailReferences > 0 || deliveryReferences > 0)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "계획 또는 출하에 사용된 수주 상세의 품목은 변경할 수 없습니다.");
            }
            if (!allowExcess && prepared.orderQty.compareTo(existing.getShippedQty() == null
                    ? ZERO : existing.getShippedQty()) < 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "수주수량은 이미 출하된 수량보다 적을 수 없습니다.");
            }
            BigDecimal plannedQty = salesOrderDAO.sumPlannedQty(
                    orderDetailParams(tenantId, salesOrderId, existing.getSalesOrderDetailId()));
            if (plannedQty != null
                    && prepared.orderQty.compareTo(plannedQty) < 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "수주수량은 기존 출하계획 수량보다 적을 수 없습니다.");
            }
            retainedDetailIds.add(existing.getSalesOrderDetailId());
        }

        List<SalesOrderDetailVO> removedDetails = new ArrayList<SalesOrderDetailVO>();
        for (SalesOrderDetailVO detail : existingDetails) {
            if (detail.getLineNo() == null || detail.getLineNo() > preparedDetails.size()) {
                int detailReferences = salesOrderDAO.countOrderDetailReferences(
                        orderDetailParams(tenantId, salesOrderId, detail.getSalesOrderDetailId()));
                int deliveryReferences = salesOrderDAO.countOrderDeliveryReferences(
                        orderDetailParams(tenantId, salesOrderId, detail.getSalesOrderDetailId()));
                if (deliveryReferences > 0 || detail.getShippedQty() != null
                        && detail.getShippedQty().signum() > 0
                        || "MANUAL".equals(planMode) && detailReferences > 0) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "계획 또는 출하에 사용된 수주 상세는 삭제할 수 없습니다.");
                }
                removedDetails.add(detail);
            }
        }
        BigDecimal headerTotal = sumTotals(preparedDetails, decimalPolicy);

        Map<String, Object> headerParams = orderParams(tenantId, salesOrderId);
        headerParams.put("orderDt", payload.getOrderDt());
        headerParams.put("customerId", payload.getCustomerId());
        headerParams.put("salesDestinationId", payload.getSalesDestinationId());
        headerParams.put("billingCustomerId", payload.getBillingCustomerId());
        headerParams.put("quotNo", normalize(payload.getQuotNo()));
        headerParams.put("deliveryDt", payload.getDeliveryDt());
        headerParams.put("deliveryPlace", normalize(payload.getDeliveryPlace()));
        headerParams.put("deliveryMethod", normalize(payload.getDeliveryMethod()));
        headerParams.put("receiptMethod", normalize(payload.getReceiptMethod()));
        headerParams.put("orderType", normalize(payload.getOrderType()));
        headerParams.put("taxType", tax.taxType);
        headerParams.put("vatIncludedAt", tax.vatIncludedAt());
        headerParams.put("totalAmt", headerTotal);
        headerParams.put("remark", normalize(payload.getRemark()));
        headerParams.put("updatedBy", userId);
        if (salesOrderDAO.updateOrderHeader(headerParams) != 1) {
            throw orderNotFound();
        }

        for (int index = 0; index < preparedDetails.size(); index++) {
            int lineNo = index + 1;
            PreparedDetail prepared = preparedDetails.get(index);
            SalesOrderDetailVO existing = existingLines.get(index);
            if (existing == null) {
                SalesOrderDetailVO inserted = persistDetail(salesOrderId, tenantId, lineNo, prepared);
                retainedDetailIds.set(index, inserted.getSalesOrderDetailId());
                continue;
            }
            Map<String, Object> detailParams = orderDetailParams(
                    tenantId, salesOrderId, existing.getSalesOrderDetailId(), lineNo, prepared, userId);
            if (salesOrderDAO.updateOrderDetail(detailParams) != 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "수주 상세가 동시에 변경되었습니다.");
            }
        }

        if ("AUTO".equals(planMode)) {
            salesDeliveryPlanService.synchronizeAutomaticPlan(
                    tenantId, userId, salesOrderId, retainedDetailIds);
        }
        for (SalesOrderDetailVO detail : removedDetails) {
            Map<String, Object> params = orderDetailParams(
                    tenantId, salesOrderId, detail.getSalesOrderDetailId());
            if (salesOrderDAO.deleteOrderDetail(params) != 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "수주 상세가 동시에 변경되었습니다.");
            }
        }
        lineStatus.recalculate(tenantId, userId, java.util.Collections.singletonList(salesOrderId));
        SalesOrderVO updated = getOrder(tenantId, userId, salesOrderId);
        // 업무 변경 이력(실패해도 예외를 던지지 않음). 같은 내용이면 서비스가 기록하지 않는다.
        changeHistory.recordUpdate(ChangeDoc.SALES_ORDER, tenantId, userId, salesOrderId, updated.getOrderNo(),
                beforeSnapshot, updated);
        return updated;
    }

    /**
     * 수정 가능한 수주 헤더를 미사용(use_at = 'N') 처리한다.
     *
     * @param tenantId 인증된 사용자의 테넌트 ID
     * @param userId 인증된 사용자의 ID
     * @param salesOrderId 수주 ID
     * @throws Exception 삭제 중 발생한 예외
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deleteOrder(Long tenantId, String userId, Long salesOrderId) throws Exception {
        validatePrincipal(tenantId, userId);
        requireEditable(tenantId, salesOrderId);
        Map<String, Object> order = orderParams(tenantId, salesOrderId);
        if (salesOrderDAO.countDeliveryReferences(order) > 0
                || salesOrderDAO.countUsedPlanLines(order) > 0
                || salesOrderDAO.countShippedDetails(order) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "출하된 계획이 있어 삭제할 수 없습니다. 출하를 먼저 삭제해 주세요.");
        }

        // 변경 이력의 삭제 전 스냅샷(헤더+상세). 삭제(소프트) 전에 읽어 둔다.
        SalesOrderVO beforeSnapshot = salesOrderDAO.selectOrder(order);
        if (beforeSnapshot != null) {
            beforeSnapshot.setDetails(salesOrderDAO.selectOrderDetails(orderParams(tenantId, salesOrderId)));
        }

        // 출하에 쓰이지 않은 계획(자동·분할 포함)은 수주와 함께 정리한다.
        List<Long> planIds = salesOrderDAO.selectPlanIdsByOrder(order);
        salesOrderDAO.deleteUnreferencedPlanLinesByOrder(order);
        if (planIds != null && !planIds.isEmpty()) {
            Map<String, Object> planParams = orderParams(tenantId, salesOrderId);
            planParams.put("planIds", planIds);
            planParams.put("updatedBy", userId);
            salesOrderDAO.softDeletePlanHeadersOfOrder(planParams);
        }

        Map<String, Object> params = orderParams(tenantId, salesOrderId);
        params.put("updatedBy", userId);
        if (salesOrderDAO.softDeleteOrderHeader(params) != 1) {
            throw orderNotFound();
        }
        // 업무 변경 이력(실패해도 예외를 던지지 않음)
        changeHistory.recordDelete(ChangeDoc.SALES_ORDER, tenantId, userId, salesOrderId,
                beforeSnapshot == null ? null : beforeSnapshot.getOrderNo(), beforeSnapshot);
    }

    private SalesOrderVO findOrder(Long tenantId, Long salesOrderId) throws Exception {
        if (tenantId == null || salesOrderId == null || salesOrderId < 1L) {
            throw orderNotFound();
        }
        SalesOrderVO order = salesOrderDAO.selectOrder(orderParams(tenantId, salesOrderId));
        if (order == null) {
            throw orderNotFound();
        }
        return order;
    }

    private void requireEditable(Long tenantId, Long salesOrderId) throws Exception {
        if (tenantId == null || salesOrderId == null || salesOrderId < 1L) {
            throw orderNotFound();
        }
        SalesOrderVO order = salesOrderDAO.selectOrderForUpdate(orderParams(tenantId, salesOrderId));
        if (order == null) {
            throw orderNotFound();
        }
        if (!EDITABLE_STATUS.equals(order.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "수주등록 상태의 수주만 수정/삭제할 수 있습니다.");
        }
    }

    private void validatePayload(SalesOrderCreateRequestVO payload) {
        validateHeader(payload);
        if (payload.getSalesDestinationId() == null || payload.getSalesDestinationId() < 1L) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "납품처를 선택해 주세요.");
        }
        if (payload.getBillingCustomerId() == null || payload.getBillingCustomerId() < 1L) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "매출처를 선택해 주세요.");
        }
        if (!StringUtils.hasText(payload.getReceiptMethod())) {
            throw badRequest("접수방법을 선택해 주세요.");
        }
        if (!StringUtils.hasText(payload.getOrderType())) {
            throw badRequest("수주구분을 선택해 주세요.");
        }
        validateText(payload.getReceiptMethod(), 30, "접수방법");
        validateText(payload.getOrderType(), 30, "수주구분");
        validateText(payload.getQuotNo(), 30, "견적번호");
        validateText(payload.getDeliveryPlace(), 200, "출하장소");
        validateText(payload.getDeliveryMethod(), 50, "배송방법");
        validateText(payload.getRemark(), 500, "비고");
    }

    private void validateCustomer(Long tenantId, Long customerId) throws Exception {
        if (!salesOrderDAO.existsCustomer(referenceParams(tenantId, customerId))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "거래처를 찾을 수 없습니다.");
        }
    }

    private void validateHeaderCodes(Long tenantId, SalesOrderCreateRequestVO payload) throws Exception {
        if (!existsCommonCode(tenantId, "SALES_RECEIPT_METHOD", payload.getReceiptMethod())) {
            throw badRequest("접수방법이 올바르지 않습니다.");
        }
        if (!existsCommonCode(tenantId, "SALES_ORDER_TYPE", payload.getOrderType())) {
            throw badRequest("수주구분이 올바르지 않습니다.");
        }
    }

    /** 요청의 부가세구분·포함 여부를 기본값(과세·미포함) 적용 후 검증한다. */
    private TaxSettings resolveTaxSettings(Long tenantId, SalesOrderCreateRequestVO payload) throws Exception {
        String taxType = normalize(payload.getTaxType());
        taxType = taxType == null ? SalesAmountCalculator.TAXABLE : taxType;
        if (!existsCommonCode(tenantId, "SALES_TAX_TYPE", taxType)) {
            throw badRequest("사용할 수 없는 부가세구분입니다.");
        }
        String vatIncludedAt = normalize(payload.getVatIncludedAt());
        vatIncludedAt = vatIncludedAt == null ? "N" : vatIncludedAt;
        if (!"Y".equals(vatIncludedAt) && !"N".equals(vatIncludedAt)) {
            throw badRequest("부가세 포함 여부는 Y 또는 N이어야 합니다.");
        }
        boolean vatIncluded = "Y".equals(vatIncludedAt);
        if (vatIncluded && !SalesAmountCalculator.TAXABLE.equals(taxType)) {
            throw badRequest("영세·면세는 부가세 포함을 선택할 수 없습니다.");
        }
        return new TaxSettings(taxType, vatIncluded);
    }

    /** 출하·납품 이력이 있는 수주는 부가세구분·포함 여부를 바꿀 수 없다. */
    private void requireTaxSettingUnchanged(Long tenantId, Long salesOrderId, TaxSettings tax,
            SalesOrderVO stored, List<SalesOrderDetailVO> existingDetails, String planMode) throws Exception {
        if (stored == null) {
            return;
        }
        String storedTaxType = stored.getTaxType() == null ? SalesAmountCalculator.TAXABLE : stored.getTaxType();
        String storedIncluded = stored.getVatIncludedAt() == null ? "N" : stored.getVatIncludedAt();
        if (storedTaxType.equals(tax.taxType) && storedIncluded.equals(tax.vatIncludedAt())) {
            return;
        }
        for (SalesOrderDetailVO detail : existingDetails) {
            Map<String, Object> params = orderDetailParams(tenantId, salesOrderId, detail.getSalesOrderDetailId());
            boolean shipped = detail.getShippedQty() != null && detail.getShippedQty().signum() > 0;
            if (shipped || salesOrderDAO.countOrderDeliveryReferences(params) > 0
                    || "MANUAL".equals(planMode) && salesOrderDAO.countOrderDetailReferences(params) > 0) {
                throw badRequest("출하·납품 이력이 있는 수주는 부가세 설정을 변경할 수 없습니다.");
            }
        }
    }

    private boolean existsCommonCode(Long tenantId, String groupCode, String code) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("groupCode", groupCode);
        params.put("code", normalize(code));
        return salesOrderDAO.existsCommonCode(params);
    }

    private void validateDestinationAndBilling(Long tenantId, SalesOrderCreateRequestVO payload) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("customerId", payload.getCustomerId());
        params.put("id", payload.getSalesDestinationId());
        if (!salesOrderDAO.existsDestination(params)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "거래처의 납품처를 찾을 수 없습니다.");
        }
        if (!salesOrderDAO.existsCustomer(referenceParams(tenantId, payload.getBillingCustomerId()))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "매출처를 찾을 수 없습니다.");
        }
    }

    private List<PreparedDetail> prepareDetails(Long tenantId, SalesOrderCreateRequestVO payload, DecimalPolicy decimalPolicy,
            TaxSettings tax)
            throws Exception {
        List<PreparedDetail> preparedDetails = new ArrayList<>();
        for (SalesOrderDetailCreateRequestVO detail : payload.getDetails()) {
            preparedDetails.add(prepareDetail(tenantId, detail, decimalPolicy, tax));
        }
        return preparedDetails;
    }

    private BigDecimal sumTotals(List<PreparedDetail> preparedDetails, DecimalPolicy decimalPolicy) {
        BigDecimal total = ZERO;
        for (PreparedDetail prepared : preparedDetails) {
            total = total.add(prepared.totalAmt);
        }
        return decimalPolicy.amount("orderTotal", total, "수주 총액");
    }

    private Map<String, Object> orderParams(Long tenantId, Long salesOrderId) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("salesOrderId", salesOrderId);
        return params;
    }

    private Map<String, Object> orderDetailParams(Long tenantId, Long salesOrderId, Long detailId) {
        Map<String, Object> params = orderParams(tenantId, salesOrderId);
        params.put("salesOrderDetailId", detailId);
        return params;
    }

    private Map<String, Object> orderDetailParams(Long tenantId, Long salesOrderId,
            Long detailId, int lineNo, PreparedDetail detail, String userId) {
        Map<String, Object> params = orderDetailParams(tenantId, salesOrderId, detailId);
        params.put("lineNo", lineNo);
        params.put("materialId", detail.materialId);
        params.put("orderQty", detail.orderQty);
        params.put("unitPrice", detail.unitPrice);
        params.put("supplyAmt", detail.supplyAmt);
        params.put("vatAmt", detail.vatAmt);
        params.put("totalAmt", detail.totalAmt);
        params.put("deliveryDt", detail.deliveryDt);
        params.put("updatedBy", userId);
        return params;
    }

    private ResponseStatusException orderNotFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "수주를 찾을 수 없습니다.");
    }

    /**
     * 단가관리에서 품목·거래처·기준일에 유효한 매출 단가 1건을 조회한다.
     */
    @Override
    public SalesUnitPriceVO findDefaultUnitPrice(Long tenantId, Long materialId, Long customerId, LocalDate baseDt)
            throws Exception {
        if (tenantId == null || tenantId < 1L) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
        if (materialId == null || materialId < 1L || customerId == null || customerId < 1L) {
            throw badRequest("품목과 거래처를 입력해 주세요.");
        }
        LocalDate effectiveDt = baseDt == null ? LocalDate.now() : baseDt;
        ItemPriceLookupVO found = priceLookupService.findPrice(tenantId, "매출", materialId, customerId, effectiveDt);
        if (found == null) {
            return null;
        }
        SalesUnitPriceVO price = new SalesUnitPriceVO();
        price.setUnitPrice(found.getUnitPrice());
        price.setCurrency(found.getCurrency());
        price.setForeignUnitPrice(found.getForeignUnitPrice());
        price.setTaxType(found.getTaxType());
        price.setVatIncludedAt(found.getVatIncludedAt());
        return price;
    }

    private void validatePrincipal(Long tenantId, String userId) {
        if (tenantId == null || tenantId < 1L || !StringUtils.hasText(userId)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private void validateHeader(SalesOrderCreateRequestVO payload) {
        if (payload == null || payload.getOrderDt() == null
                || payload.getCustomerId() == null || payload.getCustomerId() < 1L
                || payload.getDetails() == null || payload.getDetails().isEmpty()) {
            throw badRequest("수주일자, 거래처 및 상세 품목을 입력해 주세요.");
        }
    }

    private PreparedDetail prepareDetail(Long tenantId, SalesOrderDetailCreateRequestVO detail, DecimalPolicy decimalPolicy,
            TaxSettings tax)
            throws Exception {
        if (detail == null || detail.getMaterialId() == null || detail.getMaterialId() < 1L) {
            throw badRequest("상세 품목을 선택해 주세요.");
        }
        if (detail.getOrderQty() == null || detail.getOrderQty().signum() <= 0) {
            throw badRequest("주문수량은 0보다 커야 합니다.");
        }
        if (detail.getUnitPrice() == null || detail.getUnitPrice().signum() < 0) {
            throw badRequest("단가는 0 이상이어야 합니다.");
        }
        if (detail.getVatAmt() != null && detail.getVatAmt().signum() < 0) {
            throw badRequest("부가세는 0 이상이어야 합니다.");
        }
        if (!salesOrderDAO.existsMaterial(referenceParams(tenantId, detail.getMaterialId()))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "품목을 찾을 수 없습니다.");
        }

        BigDecimal quantity = decimalPolicy.input("orderQty", detail.getOrderQty(), "주문수량");
        BigDecimal unitPrice = decimalPolicy.input("unitPrice", detail.getUnitPrice(), "단가");
        SalesAmountCalculator.Amounts amounts;
        try {
            amounts = SalesAmountCalculator.calculate(decimalPolicy, quantity, unitPrice, tax.taxType,
                    tax.vatIncluded, detail.getVatAmt());
        } catch (IllegalArgumentException exception) {
            throw badRequest(exception.getMessage());
        }
        BigDecimal supplyAmt = amounts.getSupplyAmt();
        BigDecimal vatAmt = amounts.getVatAmt();
        BigDecimal totalAmt = amounts.getTotalAmt();

        return new PreparedDetail(
                detail.getMaterialId(),
                quantity,
                unitPrice,
                supplyAmt,
                vatAmt,
                totalAmt,
                detail.getDeliveryDt());
    }

    private SalesOrderDetailVO persistDetail(
            Long salesOrderId, Long tenantId, int lineNo, PreparedDetail detail) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("salesOrderId", salesOrderId);
        params.put("tenantId", tenantId);
        params.put("lineNo", lineNo);
        params.put("materialId", detail.materialId);
        params.put("orderQty", detail.orderQty);
        params.put("unitPrice", detail.unitPrice);
        params.put("supplyAmt", detail.supplyAmt);
        params.put("vatAmt", detail.vatAmt);
        params.put("totalAmt", detail.totalAmt);
        params.put("deliveryDt", detail.deliveryDt);
        params.put("shippedQty", ZERO);
        params.put("lineStatus", "대기");

        Long detailId = salesOrderDAO.insertOrderDetail(params);
        if (detailId == null || detailId < 1L) {
            throw new IllegalStateException("수주 상세 저장에 실패했습니다.");
        }

        SalesOrderDetailVO saved = new SalesOrderDetailVO();
        saved.setSalesOrderDetailId(detailId);
        saved.setSalesOrderId(salesOrderId);
        saved.setTenantId(tenantId);
        saved.setLineNo(lineNo);
        saved.setMaterialId(detail.materialId);
        saved.setOrderQty(detail.orderQty);
        saved.setUnitPrice(detail.unitPrice);
        saved.setSupplyAmt(detail.supplyAmt);
        saved.setVatAmt(detail.vatAmt);
        saved.setTotalAmt(detail.totalAmt);
        saved.setDeliveryDt(detail.deliveryDt);
        saved.setShippedQty(ZERO);
        saved.setLineStatus("대기");
        return saved;
    }

    private String generateOrderNo(Long tenantId, LocalDate orderDt) throws Exception {
        String dateKey = orderDt.toString().replace("-", "");
        Long sequence = idSequenceService.nextValue(
                ORDER_NO_GENERATOR_KEY, tenantId.toString(), dateKey);
        if (sequence == null || sequence < 1L) {
            throw new IllegalStateException("수주번호를 생성할 수 없습니다.");
        }

        String orderNo = String.format(Locale.ROOT, "SO-%s-%04d", dateKey, sequence);
        if (orderNo.length() > ORDER_NO_MAX_LENGTH) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR, "수주번호를 생성할 수 없습니다.");
        }
        return orderNo;
    }

    private Map<String, Object> referenceParams(Long tenantId, Long id) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("id", id);
        return params;
    }

    private void validateText(String value, int maxLength, String label) {
        if (value != null && value.trim().length() > maxLength) {
            throw badRequest(label + "은 " + maxLength + "자 이내로 입력해 주세요.");
        }
    }

    private String normalize(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        return value.trim();
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static final class TaxSettings {
        private final String taxType;
        private final boolean vatIncluded;

        private TaxSettings(String taxType, boolean vatIncluded) {
            this.taxType = taxType;
            this.vatIncluded = vatIncluded;
        }

        private String vatIncludedAt() {
            return vatIncluded ? "Y" : "N";
        }
    }

    private static final class PreparedDetail {
        private final Long materialId;
        private final BigDecimal orderQty;
        private final BigDecimal unitPrice;
        private final BigDecimal supplyAmt;
        private final BigDecimal vatAmt;
        private final BigDecimal totalAmt;
        private final LocalDate deliveryDt;

        private PreparedDetail(
                Long materialId,
                BigDecimal orderQty,
                BigDecimal unitPrice,
                BigDecimal supplyAmt,
                BigDecimal vatAmt,
                BigDecimal totalAmt,
                LocalDate deliveryDt) {
            this.materialId = materialId;
            this.orderQty = orderQty;
            this.unitPrice = unitPrice;
            this.supplyAmt = supplyAmt;
            this.vatAmt = vatAmt;
            this.totalAmt = totalAmt;
            this.deliveryDt = deliveryDt;
        }
    }
}
