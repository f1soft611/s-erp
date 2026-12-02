package egovframework.let.materials.outbound.create.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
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
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundCandidateVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundDetailSaveRequestVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundDetailVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundRequestRowVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundSaveRequestVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundVO;
import egovframework.let.materials.outbound.create.domain.repository.PurchaseOutboundDAO;
import egovframework.let.materials.outbound.create.service.PurchaseOutboundService;
import egovframework.com.cmm.DecimalColumnContract;
import egovframework.com.cmm.DecimalPolicy;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

/**
 * 자재출고 검증, 채번, 잔량 계산 및 저장을 처리하는 서비스 구현 클래스.
 * 재고 반영은 하지 않고 수량만 저장한다(재고 설계 확정 후 확장).
 *
 * @author S-ERP
 * @since 2026.11.25
 * @version 1.0
 */
@Service("purchaseOutboundService")
public class PurchaseOutboundServiceImpl extends EgovAbstractServiceImpl implements PurchaseOutboundService {

    private static final String OUTBOUND_NO_GENERATOR_KEY = "MATERIAL_OUTBOUND_NO";
    private static final String OUTBOUND_NO_PREFIX = "MO";
    private static final int OUTBOUND_NO_MAX_LENGTH = 30;
    private static final int REMARK_MAX_LENGTH = 500;

    private final PurchaseOutboundDAO outboundDAO;
    private final IdSequenceService idSequenceService;
    private final SystemPolicyService systemPolicyService;
    private final SystemChangeHistoryService changeHistory;

    public PurchaseOutboundServiceImpl(PurchaseOutboundDAO outboundDAO, IdSequenceService idSequenceService,
            SystemPolicyService systemPolicyService, SystemChangeHistoryService changeHistory) {
        this.outboundDAO = outboundDAO;
        this.idSequenceService = idSequenceService;
        this.systemPolicyService = systemPolicyService;
        this.changeHistory = changeHistory;
    }

    @Override
    public List<PurchaseOutboundCandidateVO> listCandidates(Long tenantId, LocalDate fromDt, LocalDate toDt,
            String keyword) throws Exception {
        if (tenantId == null || tenantId < 1L) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
        if (fromDt != null && toDt != null && fromDt.isAfter(toDt)) {
            throw badRequest("불출요청일 시작일은 종료일보다 늦을 수 없습니다.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("fromDt", fromDt);
        params.put("toDt", toDt);
        params.put("keyword", normalize(keyword));
        return outboundDAO.selectCandidates(params);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PurchaseOutboundVO createOutbound(Long tenantId, String userId, PurchaseOutboundSaveRequestVO payload)
            throws Exception {
        validatePrincipal(tenantId, userId);
        validateHeader(payload);
        List<PreparedDetail> details = prepareDetails(tenantId, payload);
        Long outbounderId = findOutbounderId(tenantId, userId);
        Map<Long, PurchaseOutboundRequestRowVO> requestRows =
                lockAndLoadRequestRows(tenantId, requestDetailIds(details), null);
        validateAgainstRequests(details, requestRows, payload.getOutboundDt());

        String outboundNo = generateOutboundNo(tenantId, payload.getOutboundDt());
        Map<String, Object> header = new HashMap<String, Object>();
        header.put("tenantId", tenantId);
        header.put("outboundNo", outboundNo);
        header.put("outboundDt", payload.getOutboundDt());
        header.put("outbounderId", outbounderId);
        header.put("remark", normalize(payload.getRemark()));
        header.put("createdBy", userId);
        Long outboundId = outboundDAO.insertOutboundHeader(header);
        if (outboundId == null || outboundId < 1L) {
            throw new IllegalStateException("자재출고 헤더 저장에 실패했습니다.");
        }
        int lineNo = 1;
        for (PreparedDetail detail : details) {
            insertDetail(tenantId, outboundId, lineNo++, detail, userId);
        }
        PurchaseOutboundVO saved = getOutbound(tenantId, outboundId);
        // 업무 변경 이력(실패해도 예외를 던지지 않음). 쓰기가 모두 끝난 뒤 마지막에 기록한다.
        changeHistory.recordCreate(ChangeDoc.PURCHASE_OUTBOUND, tenantId, userId, outboundId, outboundNo, saved);
        return saved;
    }

    @Override
    public PurchaseOutboundVO getOutbound(Long tenantId, Long purchaseOutboundId) throws Exception {
        if (tenantId == null || purchaseOutboundId == null || purchaseOutboundId < 1L) {
            throw notFound();
        }
        PurchaseOutboundVO outbound = outboundDAO.selectOutbound(outboundParams(tenantId, purchaseOutboundId));
        if (outbound == null) {
            throw notFound();
        }
        outbound.setDetails(outboundDAO.selectOutboundDetails(outboundParams(tenantId, purchaseOutboundId)));
        return outbound;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PurchaseOutboundVO updateOutbound(Long tenantId, String userId, Long purchaseOutboundId,
            PurchaseOutboundSaveRequestVO payload) throws Exception {
        validatePrincipal(tenantId, userId);
        validateHeader(payload);
        List<PurchaseOutboundDetailVO> existingList = lockOutboundAndLoadDetails(tenantId, purchaseOutboundId);
        Map<Long, PurchaseOutboundDetailVO> existingById = new LinkedHashMap<Long, PurchaseOutboundDetailVO>();
        for (PurchaseOutboundDetailVO existing : existingList) {
            existingById.put(existing.getPurchaseOutboundDetailId(), existing);
        }
        List<PreparedDetail> details = prepareDetails(tenantId, payload);

        Set<Long> requestIds = new LinkedHashSet<Long>(requestDetailIds(details));
        for (PurchaseOutboundDetailVO existing : existingList) {
            requestIds.add(existing.getPurchaseOutboundRequestDetailId());
        }
        Map<Long, PurchaseOutboundRequestRowVO> requestRows =
                lockAndLoadRequestRows(tenantId, new ArrayList<Long>(requestIds), purchaseOutboundId);
        assertEditable(existingList, requestRows);

        Set<Long> keptIds = new HashSet<Long>();
        boolean reordered = false;
        for (int index = 0; index < details.size(); index++) {
            PreparedDetail detail = details.get(index);
            if (detail.outboundDetailId == null) {
                continue;
            }
            PurchaseOutboundDetailVO existing = existingById.get(detail.outboundDetailId);
            if (existing == null || !keptIds.add(detail.outboundDetailId)
                    || !Objects.equals(existing.getPurchaseOutboundRequestDetailId(), detail.requestDetailId)) {
                throw badRequest("자재출고 상세 정보가 올바르지 않습니다. 화면을 다시 조회해 주세요.");
            }
            if (existing.getLineNo() == null || existing.getLineNo() != index + 1) {
                reordered = true;
            }
        }
        validateAgainstRequests(details, requestRows, payload.getOutboundDt());

        // 변경 이력의 수정 전 스냅샷(헤더+상세). 쓰기 전에 읽어 둔다.
        PurchaseOutboundVO before = getOutbound(tenantId, purchaseOutboundId);

        Map<String, Object> header = outboundParams(tenantId, purchaseOutboundId);
        header.put("outboundDt", payload.getOutboundDt());
        header.put("remark", normalize(payload.getRemark()));
        header.put("updatedBy", userId);
        if (outboundDAO.updateOutboundHeader(header) != 1) {
            throw notFound();
        }

        for (Long existingId : existingById.keySet()) {
            if (!keptIds.contains(existingId)
                    && outboundDAO.deleteOutboundDetail(detailParams(tenantId, purchaseOutboundId, existingId)) != 1) {
                throw concurrentChange();
            }
        }
        if (reordered) {
            outboundDAO.shiftDetailLineNos(outboundParams(tenantId, purchaseOutboundId));
        }
        for (int index = 0; index < details.size(); index++) {
            int lineNo = index + 1;
            PreparedDetail detail = details.get(index);
            if (detail.outboundDetailId == null) {
                insertDetail(tenantId, purchaseOutboundId, lineNo, detail, userId);
                continue;
            }
            PurchaseOutboundDetailVO existing = existingById.get(detail.outboundDetailId);
            boolean unchanged = detail.sameAs(existing);
            if (unchanged && !reordered) {
                continue;
            }
            Map<String, Object> params = detailParams(tenantId, purchaseOutboundId, detail.outboundDetailId);
            params.put("lineNo", lineNo);
            if (unchanged) {
                if (outboundDAO.updateDetailLineNo(params) != 1) {
                    throw concurrentChange();
                }
                continue;
            }
            params.put("outboundQty", detail.outboundQty);
            params.put("warehouseId", detail.warehouseId);
            params.put("remark", detail.remark);
            params.put("updatedBy", userId);
            if (outboundDAO.updateOutboundDetail(params) != 1) {
                throw concurrentChange();
            }
        }
        PurchaseOutboundVO updated = getOutbound(tenantId, purchaseOutboundId);
        // 업무 변경 이력(실패해도 예외를 던지지 않음). 같은 내용이면 서비스가 기록하지 않는다.
        changeHistory.recordUpdate(ChangeDoc.PURCHASE_OUTBOUND, tenantId, userId, purchaseOutboundId,
                updated.getOutboundNo(), before, updated);
        return updated;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void cancelOutbound(Long tenantId, String userId, Long purchaseOutboundId) throws Exception {
        validatePrincipal(tenantId, userId);
        List<PurchaseOutboundDetailVO> existingList = lockOutboundAndLoadDetails(tenantId, purchaseOutboundId);
        List<Long> requestIds = new ArrayList<Long>();
        for (PurchaseOutboundDetailVO existing : existingList) {
            requestIds.add(existing.getPurchaseOutboundRequestDetailId());
        }
        assertEditable(existingList, lockAndLoadRequestRows(tenantId, requestIds, purchaseOutboundId));
        // 취소는 삭제가 아니라 사용여부 변경이므로 변경 이력은 수정(전/후 스냅샷)으로 기록한다.
        PurchaseOutboundVO before = getOutbound(tenantId, purchaseOutboundId);
        Map<String, Object> params = outboundParams(tenantId, purchaseOutboundId);
        params.put("updatedBy", userId);
        if (outboundDAO.cancelOutboundHeader(params) != 1) {
            throw notFound();
        }
        PurchaseOutboundVO canceled = getOutbound(tenantId, purchaseOutboundId);
        changeHistory.recordUpdate(ChangeDoc.PURCHASE_OUTBOUND, tenantId, userId, purchaseOutboundId,
                canceled.getOutboundNo(), before, canceled);
    }

    /**
     * 출고를 수정·취소할 수 있는지 판단하는 단일 지점이다. 현재는 의뢰마감된 품목이 있으면 막는다.
     * 재고 프로세스가 확정되어 "삭제 후 재처리"로 정책이 바뀌면 이 메서드만 교체한다.
     */
    private void assertEditable(List<PurchaseOutboundDetailVO> existingList,
            Map<Long, PurchaseOutboundRequestRowVO> requestRows) {
        for (PurchaseOutboundDetailVO existing : existingList) {
            PurchaseOutboundRequestRowVO row = requestRows.get(existing.getPurchaseOutboundRequestDetailId());
            if (row != null && "Y".equals(row.getCloseAt())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "마감된 의뢰 품목의 출고는 수정하거나 취소할 수 없습니다.");
            }
        }
    }

    /** 정상 출고 헤더를 잠그고 상세를 읽는다. 없거나 이미 취소됐으면 404. */
    private List<PurchaseOutboundDetailVO> lockOutboundAndLoadDetails(Long tenantId, Long purchaseOutboundId)
            throws Exception {
        if (purchaseOutboundId == null || purchaseOutboundId < 1L
                || outboundDAO.selectOutboundForUpdate(outboundParams(tenantId, purchaseOutboundId)) == null) {
            throw notFound();
        }
        return outboundDAO.selectOutboundDetails(outboundParams(tenantId, purchaseOutboundId));
    }

    /** 의뢰 상세 행을 잠근 뒤(별도 문장) 최신 출고 합계와 함께 읽는다. 정상 의뢰의 행이 아니면 404. */
    private Map<Long, PurchaseOutboundRequestRowVO> lockAndLoadRequestRows(Long tenantId, List<Long> ids,
            Long excludeOutboundId) throws Exception {
        Map<Long, PurchaseOutboundRequestRowVO> rows = new HashMap<Long, PurchaseOutboundRequestRowVO>();
        if (ids.isEmpty()) {
            return rows;
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("ids", ids);
        params.put("excludeOutboundId", excludeOutboundId);
        List<Long> locked = outboundDAO.lockRequestRows(params);
        if (locked == null || locked.size() != new HashSet<Long>(ids).size()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "출고할 의뢰 품목을 찾을 수 없거나 취소된 의뢰입니다.");
        }
        for (PurchaseOutboundRequestRowVO row : outboundDAO.selectRequestRows(params)) {
            rows.put(row.getPurchaseOutboundRequestDetailId(), row);
        }
        return rows;
    }

    /** 의뢰마감, 불출요청일, 잔량을 검증한다. */
    private void validateAgainstRequests(List<PreparedDetail> details,
            Map<Long, PurchaseOutboundRequestRowVO> requestRows, LocalDate outboundDt) {
        for (PreparedDetail detail : details) {
            PurchaseOutboundRequestRowVO row = requestRows.get(detail.requestDetailId);
            if (row == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "출고할 의뢰 품목을 찾을 수 없거나 취소된 의뢰입니다.");
            }
            String label = row.getRequestNo() + " " + row.getLineNo() + "행";
            if ("Y".equals(row.getCloseAt())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "마감된 의뢰 품목은 출고할 수 없습니다. (" + label + ")");
            }
            if (row.getOutRequestDt() != null && outboundDt.isBefore(row.getOutRequestDt())) {
                throw badRequest("출고일은 불출요청일(" + row.getOutRequestDt() + ")보다 이를 수 없습니다. (" + label + ")");
            }
            BigDecimal other = row.getOtherOutboundQty() == null ? BigDecimal.ZERO : row.getOtherOutboundQty();
            BigDecimal remain = row.getRequestQty().subtract(other);
            if (detail.outboundQty.compareTo(remain) > 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "출고수량이 의뢰 잔량을 초과합니다. (" + label + ", 잔량 " + remain.stripTrailingZeros().toPlainString() + ")");
            }
        }
    }

    private Long findOutbounderId(Long tenantId, String userId) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("loginCode", userId);
        Long outbounderId = outboundDAO.selectOutbounderId(params);
        if (outbounderId == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "출고담당자 사용자 정보를 찾을 수 없습니다.");
        }
        return outbounderId;
    }

    private void insertDetail(Long tenantId, Long outboundId, int lineNo, PreparedDetail detail, String userId)
            throws Exception {
        Map<String, Object> params = outboundParams(tenantId, outboundId);
        params.put("lineNo", lineNo);
        params.put("purchaseOutboundRequestDetailId", detail.requestDetailId);
        params.put("outboundQty", detail.outboundQty);
        params.put("warehouseId", detail.warehouseId);
        params.put("remark", detail.remark);
        params.put("createdBy", userId);
        Long detailId = outboundDAO.insertOutboundDetail(params);
        if (detailId == null || detailId < 1L) {
            throw new IllegalStateException("자재출고 상세 저장에 실패했습니다.");
        }
    }

    private List<PreparedDetail> prepareDetails(Long tenantId, PurchaseOutboundSaveRequestVO payload)
            throws Exception {
        DecimalPolicy decimalPolicy = DecimalPolicy.forModule("MATERIALS", systemPolicyService.getGridDecimals(tenantId),
                DecimalColumnContract.forDocument("materials.outbound"));
        List<PreparedDetail> prepared = new ArrayList<PreparedDetail>();
        Set<Long> requestIds = new HashSet<Long>();
        Map<Long, Boolean> warehouseChecked = new HashMap<Long, Boolean>();
        for (PurchaseOutboundDetailSaveRequestVO detail : payload.getDetails()) {
            if (detail == null || detail.getPurchaseOutboundRequestDetailId() == null
                    || detail.getPurchaseOutboundRequestDetailId() < 1L) {
                throw badRequest("출고할 의뢰 품목을 선택해 주세요.");
            }
            if (!requestIds.add(detail.getPurchaseOutboundRequestDetailId())) {
                throw badRequest("같은 의뢰 품목을 한 출고에 두 번 담을 수 없습니다.");
            }
            if (detail.getOutboundQty() == null || detail.getOutboundQty().signum() <= 0) {
                throw badRequest("출고수량은 0보다 커야 합니다.");
            }
            if (detail.getWarehouseId() == null || detail.getWarehouseId() < 1L) {
                throw badRequest("출고창고를 선택해 주세요.");
            }
            validateText(detail.getRemark(), REMARK_MAX_LENGTH, "비고");
            Boolean usable = warehouseChecked.get(detail.getWarehouseId());
            if (usable == null) {
                Map<String, Object> params = new HashMap<String, Object>();
                params.put("tenantId", tenantId);
                params.put("id", detail.getWarehouseId());
                usable = outboundDAO.existsWarehouse(params);
                warehouseChecked.put(detail.getWarehouseId(), usable);
            }
            if (!usable) {
                throw badRequest("사용할 수 없는 창고입니다.");
            }
            prepared.add(new PreparedDetail(detail.getPurchaseOutboundDetailId(),
                    detail.getPurchaseOutboundRequestDetailId(), decimalPolicy.input("outboundQty", detail.getOutboundQty(), "출고수량"),
                    detail.getWarehouseId(), normalize(detail.getRemark())));
        }
        return prepared;
    }

    private static List<Long> requestDetailIds(List<PreparedDetail> details) {
        List<Long> ids = new ArrayList<Long>();
        for (PreparedDetail detail : details) {
            ids.add(detail.requestDetailId);
        }
        return ids;
    }

    private String generateOutboundNo(Long tenantId, LocalDate outboundDt) throws Exception {
        String dateKey = outboundDt.toString().replace("-", "");
        Long sequence = idSequenceService.nextValue(OUTBOUND_NO_GENERATOR_KEY, tenantId.toString(), dateKey);
        if (sequence == null || sequence < 1L) {
            throw new IllegalStateException("자재출고번호를 생성할 수 없습니다.");
        }
        String outboundNo = String.format(Locale.ROOT, "%s-%s-%04d", OUTBOUND_NO_PREFIX, dateKey, sequence);
        if (outboundNo.length() > OUTBOUND_NO_MAX_LENGTH) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "자재출고번호를 생성할 수 없습니다.");
        }
        return outboundNo;
    }

    private void validatePrincipal(Long tenantId, String userId) {
        if (tenantId == null || tenantId < 1L || !StringUtils.hasText(userId)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private void validateHeader(PurchaseOutboundSaveRequestVO payload) {
        if (payload == null || payload.getOutboundDt() == null
                || payload.getDetails() == null || payload.getDetails().isEmpty()) {
            throw badRequest("출고일과 상세 품목을 입력해 주세요.");
        }
        validateText(payload.getRemark(), REMARK_MAX_LENGTH, "비고");
    }

    private void validateText(String value, int maxLength, String label) {
        if (value != null && value.trim().length() > maxLength) {
            throw badRequest(label + "는 " + maxLength + "자 이내로 입력해 주세요.");
        }
    }

    private Map<String, Object> outboundParams(Long tenantId, Long purchaseOutboundId) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("purchaseOutboundId", purchaseOutboundId);
        return params;
    }

    private Map<String, Object> detailParams(Long tenantId, Long purchaseOutboundId, Long detailId) {
        Map<String, Object> params = outboundParams(tenantId, purchaseOutboundId);
        params.put("purchaseOutboundDetailId", detailId);
        return params;
    }

    private static String normalize(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "자재출고를 찾을 수 없거나 이미 취소되었습니다.");
    }

    private ResponseStatusException concurrentChange() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "자재출고 상세가 동시에 변경되었습니다. 다시 조회해 주세요.");
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static final class PreparedDetail {
        private final Long outboundDetailId;
        private final Long requestDetailId;
        private final BigDecimal outboundQty;
        private final Long warehouseId;
        private final String remark;

        private PreparedDetail(Long outboundDetailId, Long requestDetailId, BigDecimal outboundQty,
                Long warehouseId, String remark) {
            this.outboundDetailId = outboundDetailId;
            this.requestDetailId = requestDetailId;
            this.outboundQty = outboundQty;
            this.warehouseId = warehouseId;
            this.remark = remark;
        }

        private boolean sameAs(PurchaseOutboundDetailVO existing) {
            return existing.getOutboundQty() != null && outboundQty.compareTo(existing.getOutboundQty()) == 0
                    && Objects.equals(warehouseId, existing.getWarehouseId())
                    && Objects.equals(remark, normalize(existing.getRemark()));
        }
    }
}
