package egovframework.let.materials.outbound.request.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestDetailSaveRequestVO;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestDetailVO;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestSaveRequestVO;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestVO;
import egovframework.let.materials.outbound.request.domain.repository.PurchaseOutboundRequestDAO;
import egovframework.let.materials.outbound.request.service.PurchaseOutboundRequestService;
import egovframework.let.materials.request.create.domain.model.PurchaseRequestRequesterVO;
import egovframework.com.cmm.DecimalColumnContract;
import egovframework.com.cmm.DecimalPolicy;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

/**
 * 자재출고의뢰 검증, 채번 및 저장을 처리하는 서비스 구현 클래스.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
@Service("purchaseOutboundRequestService")
public class PurchaseOutboundRequestServiceImpl extends EgovAbstractServiceImpl
        implements PurchaseOutboundRequestService {

    private static final String REQUEST_NO_GENERATOR_KEY = "MATERIAL_OUTBOUND_REQUEST_NO";
    private static final String REQUEST_NO_PREFIX = "MQ";
    private static final int REQUEST_NO_MAX_LENGTH = 30;
    private static final int REMARK_MAX_LENGTH = 500;
    /** 출고의뢰 가능 품목계정(ITEM_TYPE): 원재료, 부재료, 소모품. 구매요청과 같은 구매자재 범위. */
    static final Set<String> OUTBOUND_MATERIAL_TYPE_CODES =
            Collections.unmodifiableSet(new HashSet<String>(Arrays.asList("RAW", "SUB", "SUPPLY")));

    private final PurchaseOutboundRequestDAO requestDAO;
    private final IdSequenceService idSequenceService;
    private final SystemPolicyService systemPolicyService;
    private final SystemChangeHistoryService changeHistory;

    public PurchaseOutboundRequestServiceImpl(PurchaseOutboundRequestDAO requestDAO,
            IdSequenceService idSequenceService, SystemPolicyService systemPolicyService,
            SystemChangeHistoryService changeHistory) {
        this.requestDAO = requestDAO;
        this.idSequenceService = idSequenceService;
        this.systemPolicyService = systemPolicyService;
        this.changeHistory = changeHistory;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PurchaseOutboundRequestVO createRequest(Long tenantId, String userId,
            PurchaseOutboundRequestSaveRequestVO payload) throws Exception {
        validatePrincipal(tenantId, userId);
        validateHeader(payload);
        List<PreparedDetail> details = prepareDetails(tenantId, payload);
        PurchaseRequestRequesterVO requester = findRequester(tenantId, userId);

        String requestNo = generateRequestNo(tenantId, payload.getRequestDt());
        Map<String, Object> header = new HashMap<String, Object>();
        header.put("tenantId", tenantId);
        header.put("requestNo", requestNo);
        header.put("requestDt", payload.getRequestDt());
        header.put("requesterId", requester.getUserId());
        header.put("requestDeptId", requester.getDepartmentId());
        header.put("remark", normalize(payload.getRemark()));
        header.put("createdBy", userId);
        Long requestId = requestDAO.insertRequestHeader(header);
        if (requestId == null || requestId < 1L) {
            throw new IllegalStateException("자재출고의뢰 헤더 저장에 실패했습니다.");
        }

        int lineNo = 1;
        for (PreparedDetail detail : details) {
            insertDetail(tenantId, requestId, lineNo++, detail, userId);
        }
        PurchaseOutboundRequestVO saved = getRequest(tenantId, requestId);
        // 업무 변경 이력(실패해도 예외를 던지지 않음). 쓰기가 모두 끝난 뒤 마지막에 기록한다.
        changeHistory.recordCreate(ChangeDoc.PURCHASE_OUTBOUND_REQUEST, tenantId, userId, requestId, requestNo, saved);
        return saved;
    }

    @Override
    public PurchaseOutboundRequestVO getRequest(Long tenantId, Long purchaseOutboundRequestId) throws Exception {
        if (tenantId == null || purchaseOutboundRequestId == null || purchaseOutboundRequestId < 1L) {
            throw notFound();
        }
        PurchaseOutboundRequestVO request =
                requestDAO.selectRequest(requestParams(tenantId, purchaseOutboundRequestId));
        if (request == null) {
            throw notFound();
        }
        request.setDetails(requestDAO.selectRequestDetails(requestParams(tenantId, purchaseOutboundRequestId)));
        return request;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PurchaseOutboundRequestVO updateRequest(Long tenantId, String userId, Long purchaseOutboundRequestId,
            PurchaseOutboundRequestSaveRequestVO payload) throws Exception {
        validatePrincipal(tenantId, userId);
        validateHeader(payload);
        Map<Long, PurchaseOutboundRequestDetailVO> existingById =
                lockAndLoadDetails(tenantId, purchaseOutboundRequestId);
        List<PreparedDetail> details = prepareDetails(tenantId, payload);

        Set<Long> keptIds = new HashSet<Long>();
        boolean reordered = false;
        for (int index = 0; index < details.size(); index++) {
            Long detailId = details.get(index).detailId;
            if (detailId == null) {
                continue;
            }
            PurchaseOutboundRequestDetailVO existing = existingById.get(detailId);
            if (existing == null || !keptIds.add(detailId)) {
                throw badRequest("자재출고의뢰 상세 정보가 올바르지 않습니다. 화면을 다시 조회해 주세요.");
            }
            if (existing.getLineNo() == null || existing.getLineNo() != index + 1) {
                reordered = true;
            }
            if (isLocked(existing) && !details.get(index).sameAs(existing)) {
                throw lockedConflict("수정");
            }
        }
        for (Map.Entry<Long, PurchaseOutboundRequestDetailVO> entry : existingById.entrySet()) {
            if (!keptIds.contains(entry.getKey()) && isLocked(entry.getValue())) {
                throw lockedConflict("삭제");
            }
        }

        // 변경 이력의 수정 전 스냅샷(헤더+상세). 쓰기 전에 읽어 둔다.
        PurchaseOutboundRequestVO before = getRequest(tenantId, purchaseOutboundRequestId);

        Map<String, Object> header = requestParams(tenantId, purchaseOutboundRequestId);
        header.put("requestDt", payload.getRequestDt());
        header.put("remark", normalize(payload.getRemark()));
        header.put("updatedBy", userId);
        if (requestDAO.updateRequestHeader(header) != 1) {
            throw notFound();
        }

        for (Long existingId : existingById.keySet()) {
            if (!keptIds.contains(existingId)) {
                Map<String, Object> params = detailParams(tenantId, purchaseOutboundRequestId, existingId);
                if (requestDAO.deleteRequestDetail(params) != 1) {
                    throw concurrentChange();
                }
            }
        }
        if (reordered) {
            requestDAO.shiftDetailLineNos(requestParams(tenantId, purchaseOutboundRequestId));
        }

        for (int index = 0; index < details.size(); index++) {
            int lineNo = index + 1;
            PreparedDetail detail = details.get(index);
            if (detail.detailId == null) {
                insertDetail(tenantId, purchaseOutboundRequestId, lineNo, detail, userId);
                continue;
            }
            PurchaseOutboundRequestDetailVO existing = existingById.get(detail.detailId);
            boolean unchanged = detail.sameAs(existing);
            if (unchanged && !reordered) {
                continue;
            }
            Map<String, Object> params = detailParams(tenantId, purchaseOutboundRequestId, detail.detailId);
            params.put("lineNo", lineNo);
            if (unchanged) {
                // 값은 그대로이고 순번만 바뀐 행(출고 이력이 있는 잠긴 행 포함)은 순번만 갱신한다.
                if (requestDAO.updateDetailLineNo(params) != 1) {
                    throw concurrentChange();
                }
                continue;
            }
            putDetailValues(params, lineNo, detail);
            params.put("updatedBy", userId);
            if (requestDAO.updateRequestDetail(params) != 1) {
                throw concurrentChange();
            }
        }
        PurchaseOutboundRequestVO updated = getRequest(tenantId, purchaseOutboundRequestId);
        // 업무 변경 이력(실패해도 예외를 던지지 않음). 같은 내용이면 서비스가 기록하지 않는다.
        changeHistory.recordUpdate(ChangeDoc.PURCHASE_OUTBOUND_REQUEST, tenantId, userId,
                purchaseOutboundRequestId, updated.getRequestNo(), before, updated);
        return updated;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deleteRequest(Long tenantId, String userId, Long purchaseOutboundRequestId) throws Exception {
        validatePrincipal(tenantId, userId);
        Map<Long, PurchaseOutboundRequestDetailVO> existingById =
                lockAndLoadDetails(tenantId, purchaseOutboundRequestId);
        for (PurchaseOutboundRequestDetailVO existing : existingById.values()) {
            if (isLocked(existing)) {
                throw lockedConflict("삭제");
            }
        }
        // 변경 이력의 삭제 전 스냅샷(헤더+상세). 삭제(소프트) 전에 읽어 둔다.
        PurchaseOutboundRequestVO before = getRequest(tenantId, purchaseOutboundRequestId);
        Map<String, Object> params = requestParams(tenantId, purchaseOutboundRequestId);
        params.put("updatedBy", userId);
        if (requestDAO.softDeleteRequestHeader(params) != 1) {
            throw notFound();
        }
        changeHistory.recordDelete(ChangeDoc.PURCHASE_OUTBOUND_REQUEST, tenantId, userId,
                purchaseOutboundRequestId, before.getRequestNo(), before);
    }

    /** 헤더와 상세 행을 잠그고 상세를 ID 키로 읽는다(출고 등록과 동시 변경 방지). */
    private Map<Long, PurchaseOutboundRequestDetailVO> lockAndLoadDetails(Long tenantId,
            Long purchaseOutboundRequestId) throws Exception {
        if (purchaseOutboundRequestId == null || purchaseOutboundRequestId < 1L) {
            throw notFound();
        }
        if (requestDAO.selectRequestForUpdate(requestParams(tenantId, purchaseOutboundRequestId)) == null) {
            throw notFound();
        }
        requestDAO.lockRequestDetails(requestParams(tenantId, purchaseOutboundRequestId));
        Map<Long, PurchaseOutboundRequestDetailVO> byId =
                new LinkedHashMap<Long, PurchaseOutboundRequestDetailVO>();
        for (PurchaseOutboundRequestDetailVO existing
                : requestDAO.selectRequestDetails(requestParams(tenantId, purchaseOutboundRequestId))) {
            byId.put(existing.getPurchaseOutboundRequestDetailId(), existing);
        }
        return byId;
    }

    /** 출고 이력이 있거나 의뢰마감된 행은 수정·삭제할 수 없다. */
    private static boolean isLocked(PurchaseOutboundRequestDetailVO detail) {
        return (detail.getOutboundQty() != null && detail.getOutboundQty().signum() > 0)
                || "Y".equals(detail.getCloseAt());
    }

    private PurchaseRequestRequesterVO findRequester(Long tenantId, String userId) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("loginCode", userId);
        PurchaseRequestRequesterVO requester = requestDAO.selectRequester(params);
        if (requester == null || requester.getUserId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "요청자 사용자 정보를 찾을 수 없습니다.");
        }
        return requester;
    }

    private void insertDetail(Long tenantId, Long requestId, int lineNo, PreparedDetail detail, String userId)
            throws Exception {
        Map<String, Object> params = requestParams(tenantId, requestId);
        putDetailValues(params, lineNo, detail);
        params.put("createdBy", userId);
        Long detailId = requestDAO.insertRequestDetail(params);
        if (detailId == null || detailId < 1L) {
            throw new IllegalStateException("자재출고의뢰 상세 저장에 실패했습니다.");
        }
    }

    private void putDetailValues(Map<String, Object> params, int lineNo, PreparedDetail detail) {
        params.put("lineNo", lineNo);
        params.put("materialId", detail.materialId);
        params.put("requestQty", detail.requestQty);
        params.put("outRequestDt", detail.outRequestDt);
        params.put("warehouseId", detail.warehouseId);
        params.put("useType", detail.useType);
        params.put("requestRemark", detail.requestRemark);
    }

    private List<PreparedDetail> prepareDetails(Long tenantId, PurchaseOutboundRequestSaveRequestVO payload)
            throws Exception {
        DecimalPolicy decimalPolicy = DecimalPolicy.forModule("MATERIALS", systemPolicyService.getGridDecimals(tenantId),
                DecimalColumnContract.forDocument("materials.outbound"));
        List<PreparedDetail> prepared = new ArrayList<PreparedDetail>();
        for (PurchaseOutboundRequestDetailSaveRequestVO detail : payload.getDetails()) {
            prepared.add(prepareDetail(tenantId, detail, decimalPolicy));
        }
        return prepared;
    }

    private PreparedDetail prepareDetail(Long tenantId, PurchaseOutboundRequestDetailSaveRequestVO detail,
            DecimalPolicy decimalPolicy)
            throws Exception {
        if (detail == null || detail.getMaterialId() == null || detail.getMaterialId() < 1L) {
            throw badRequest("품목을 선택해 주세요.");
        }
        if (detail.getRequestQty() == null || detail.getRequestQty().signum() <= 0) {
            throw badRequest("요청수량은 0보다 커야 합니다.");
        }
        if (detail.getOutRequestDt() == null) {
            throw badRequest("불출요청일을 입력해 주세요.");
        }
        String useType = normalize(detail.getUseType());
        if (useType == null) {
            throw badRequest("사용용도를 선택해 주세요.");
        }
        validateText(detail.getRequestRemark(), REMARK_MAX_LENGTH, "비고");
        BigDecimal requestQty = decimalPolicy.input("requestQty", detail.getRequestQty(), "요청수량");

        String materialTypeCode = requestDAO.selectMaterialTypeCode(
                referenceParams(tenantId, "id", detail.getMaterialId()));
        if (materialTypeCode == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "품목을 찾을 수 없습니다.");
        }
        if (!OUTBOUND_MATERIAL_TYPE_CODES.contains(materialTypeCode.trim())) {
            throw badRequest("출고의뢰할 수 없는 품목계정입니다. 원재료, 부재료, 소모품만 선택할 수 있습니다.");
        }
        if (!requestDAO.existsUseType(referenceParams(tenantId, "code", useType))) {
            throw badRequest("사용할 수 없는 사용용도입니다.");
        }
        if (detail.getWarehouseId() != null
                && !requestDAO.existsWarehouse(referenceParams(tenantId, "id", detail.getWarehouseId()))) {
            throw badRequest("사용할 수 없는 창고입니다.");
        }
        return new PreparedDetail(detail.getPurchaseOutboundRequestDetailId(), detail.getMaterialId(), requestQty,
                detail.getOutRequestDt(), detail.getWarehouseId(), useType, normalize(detail.getRequestRemark()));
    }

    private String generateRequestNo(Long tenantId, LocalDate requestDt) throws Exception {
        String dateKey = requestDt.toString().replace("-", "");
        Long sequence = idSequenceService.nextValue(REQUEST_NO_GENERATOR_KEY, tenantId.toString(), dateKey);
        if (sequence == null || sequence < 1L) {
            throw new IllegalStateException("자재출고의뢰번호를 생성할 수 없습니다.");
        }
        String requestNo = String.format(Locale.ROOT, "%s-%s-%04d", REQUEST_NO_PREFIX, dateKey, sequence);
        if (requestNo.length() > REQUEST_NO_MAX_LENGTH) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "자재출고의뢰번호를 생성할 수 없습니다.");
        }
        return requestNo;
    }

    private void validatePrincipal(Long tenantId, String userId) {
        if (tenantId == null || tenantId < 1L || !StringUtils.hasText(userId)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private void validateHeader(PurchaseOutboundRequestSaveRequestVO payload) {
        if (payload == null || payload.getRequestDt() == null
                || payload.getDetails() == null || payload.getDetails().isEmpty()) {
            throw badRequest("의뢰일과 상세 품목을 입력해 주세요.");
        }
        validateText(payload.getRemark(), REMARK_MAX_LENGTH, "비고");
    }

    private void validateText(String value, int maxLength, String label) {
        if (value != null && value.trim().length() > maxLength) {
            throw badRequest(label + "는 " + maxLength + "자 이내로 입력해 주세요.");
        }
    }

    private Map<String, Object> requestParams(Long tenantId, Long purchaseOutboundRequestId) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("purchaseOutboundRequestId", purchaseOutboundRequestId);
        return params;
    }

    private Map<String, Object> detailParams(Long tenantId, Long purchaseOutboundRequestId, Long detailId) {
        Map<String, Object> params = requestParams(tenantId, purchaseOutboundRequestId);
        params.put("purchaseOutboundRequestDetailId", detailId);
        return params;
    }

    private Map<String, Object> referenceParams(Long tenantId, String key, Object value) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put(key, value);
        return params;
    }

    private static String normalize(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "자재출고의뢰를 찾을 수 없습니다.");
    }

    private ResponseStatusException concurrentChange() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "자재출고의뢰 상세가 동시에 변경되었습니다. 다시 조회해 주세요.");
    }

    private ResponseStatusException lockedConflict(String action) {
        return new ResponseStatusException(HttpStatus.CONFLICT,
                "출고되었거나 마감된 품목은 " + action + "할 수 없습니다.");
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static final class PreparedDetail {
        private final Long detailId;
        private final Long materialId;
        private final BigDecimal requestQty;
        private final LocalDate outRequestDt;
        private final Long warehouseId;
        private final String useType;
        private final String requestRemark;

        private PreparedDetail(Long detailId, Long materialId, BigDecimal requestQty, LocalDate outRequestDt,
                Long warehouseId, String useType, String requestRemark) {
            this.detailId = detailId;
            this.materialId = materialId;
            this.requestQty = requestQty;
            this.outRequestDt = outRequestDt;
            this.warehouseId = warehouseId;
            this.useType = useType;
            this.requestRemark = requestRemark;
        }

        private boolean sameAs(PurchaseOutboundRequestDetailVO existing) {
            return Objects.equals(materialId, existing.getMaterialId())
                    && existing.getRequestQty() != null && requestQty.compareTo(existing.getRequestQty()) == 0
                    && Objects.equals(outRequestDt, existing.getOutRequestDt())
                    && Objects.equals(warehouseId, existing.getWarehouseId())
                    && Objects.equals(useType, existing.getUseType())
                    && Objects.equals(requestRemark, normalize(existing.getRequestRemark()));
        }
    }
}
