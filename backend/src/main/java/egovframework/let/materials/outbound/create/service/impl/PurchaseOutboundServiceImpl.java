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

import egovframework.let.co.master.location.service.LocationService;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundCandidateVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundDetailSaveRequestVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundDetailVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundLotRefVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundRequestRowVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundSaveRequestVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundVO;
import egovframework.let.materials.outbound.create.domain.repository.PurchaseOutboundDAO;
import egovframework.let.materials.outbound.create.service.PurchaseOutboundService;
import egovframework.com.cmm.DecimalColumnContract;
import egovframework.com.cmm.DecimalPolicy;
import egovframework.let.stock.ledger.domain.model.StockUnitKeyVO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

/**
 * 자재출고 검증, 채번, 잔량 계산, 재고 반영 및 저장을 처리하는 서비스 구현 클래스.
 * 재고(수불 이력·현재고)는 PurchaseOutboundStockRecorder → StockLedgerService로만 바꾼다.
 * 사양서 docs/spec/20261205/20261205_002_출고재고연결_상세사양서.md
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
    private static final int LOCATION_MAX_LENGTH = 50;

    private final PurchaseOutboundDAO outboundDAO;
    private final IdSequenceService idSequenceService;
    private final SystemPolicyService systemPolicyService;
    private final SystemChangeHistoryService changeHistory;
    private final LocationService locationService;
    private final PurchaseOutboundStockRecorder stockRecorder;

    public PurchaseOutboundServiceImpl(PurchaseOutboundDAO outboundDAO, IdSequenceService idSequenceService,
            SystemPolicyService systemPolicyService, SystemChangeHistoryService changeHistory,
            LocationService locationService, PurchaseOutboundStockRecorder stockRecorder) {
        this.outboundDAO = outboundDAO;
        this.idSequenceService = idSequenceService;
        this.systemPolicyService = systemPolicyService;
        this.changeHistory = changeHistory;
        this.locationService = locationService;
        this.stockRecorder = stockRecorder;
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
        List<PreparedDetail> details = prepareDetails(tenantId, payload, null);
        Long outbounderId = findOutbounderId(tenantId, userId);
        Map<Long, PurchaseOutboundRequestRowVO> requestRows =
                lockAndLoadRequestRows(tenantId, requestDetailIds(details), null);
        validateAgainstRequests(tenantId, details, requestRows, payload.getOutboundDt());
        // 교착 방지: 재고 행을 고정 순서로 먼저 잠근다(번호 채번·저장보다 앞).
        lockStockRows(tenantId, null, details, requestRows);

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
            Long detailId = insertDetail(tenantId, outboundId, lineNo++, detail, userId);
            recordStock(tenantId, userId, outboundId, outboundNo, payload.getOutboundDt(), detailId, detail,
                    requestRows);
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
        List<PreparedDetail> details = prepareDetails(tenantId, payload, existingById);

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
        validateAgainstRequests(tenantId, details, requestRows, payload.getOutboundDt());
        // 교착 방지: 기존 문서가 건드린 재고 행과 새 행을 합쳐 고정 순서로 먼저 잠근다.
        lockStockRows(tenantId, purchaseOutboundId, details, requestRows);

        // 변경 이력의 수정 전 스냅샷(헤더+상세). 쓰기 전에 읽어 둔다.
        PurchaseOutboundVO before = getOutbound(tenantId, purchaseOutboundId);
        String outboundNo = before.getOutboundNo();
        boolean dateChanged = !Objects.equals(before.getOutboundDt(), payload.getOutboundDt());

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
        // 재고 복원을 먼저 모두 끝낸 뒤(뺀 행, 바뀐 행) 새 값을 기록한다. 같은 LOT 수량 변경이 재고 부족으로 오탐되지 않는다.
        for (Long existingId : existingById.keySet()) {
            if (!keptIds.contains(existingId)) {
                stockRecorder.reverseDetail(tenantId, userId, existingId);
            }
        }
        Set<Long> repostIds = new HashSet<Long>();
        for (PreparedDetail detail : details) {
            if (detail.outboundDetailId == null) {
                continue;
            }
            PurchaseOutboundDetailVO existing = existingById.get(detail.outboundDetailId);
            boolean hadStock = existing.getLotId() != null;
            if (detail.lotId == null) {
                continue; // 재고 연결 이전 행을 그대로 둔 경우(준비 단계에서 수량·창고 불변 확인)
            }
            if (!hadStock || dateChanged || detail.stockKeyChanged(existing)) {
                if (hadStock) {
                    stockRecorder.reverseDetail(tenantId, userId, detail.outboundDetailId);
                }
                repostIds.add(detail.outboundDetailId);
            }
        }
        if (reordered) {
            outboundDAO.shiftDetailLineNos(outboundParams(tenantId, purchaseOutboundId));
        }
        // 행끼리 (창고·Location·LOT) 키를 맞바꾸면 한 행씩 UPDATE할 때 유일 제약과 순간 충돌한다.
        // 키가 바뀌는 기존 재고 연결 행의 키를 먼저 비워 둔 뒤(NULL은 서로 다르게 취급) 최종 값으로 갱신한다.
        for (PreparedDetail detail : details) {
            if (detail.outboundDetailId == null || detail.lotId == null) {
                continue;
            }
            PurchaseOutboundDetailVO existing = existingById.get(detail.outboundDetailId);
            if (existing.getLotId() != null && detail.stockPlaceChanged(existing)
                    && outboundDAO.clearDetailStockKey(
                            detailParams(tenantId, purchaseOutboundId, detail.outboundDetailId)) != 1) {
                throw concurrentChange();
            }
        }
        for (int index = 0; index < details.size(); index++) {
            int lineNo = index + 1;
            PreparedDetail detail = details.get(index);
            if (detail.outboundDetailId == null) {
                Long newId = insertDetail(tenantId, purchaseOutboundId, lineNo, detail, userId);
                recordStock(tenantId, userId, purchaseOutboundId, outboundNo, payload.getOutboundDt(), newId, detail,
                        requestRows);
                continue;
            }
            PurchaseOutboundDetailVO existing = existingById.get(detail.outboundDetailId);
            boolean unchanged = detail.sameAs(existing);
            if (!unchanged || reordered) {
                Map<String, Object> params = detailParams(tenantId, purchaseOutboundId, detail.outboundDetailId);
                params.put("lineNo", lineNo);
                if (unchanged) {
                    if (outboundDAO.updateDetailLineNo(params) != 1) {
                        throw concurrentChange();
                    }
                } else {
                    params.put("outboundQty", detail.outboundQty);
                    params.put("warehouseId", detail.warehouseId);
                    params.put("locationCode", detail.locationCode);
                    params.put("lotId", detail.lotId);
                    params.put("lotNo", detail.lotNo);
                    params.put("remark", detail.remark);
                    params.put("updatedBy", userId);
                    if (outboundDAO.updateOutboundDetail(params) != 1) {
                        throw concurrentChange();
                    }
                }
            }
            if (repostIds.contains(detail.outboundDetailId)) {
                recordStock(tenantId, userId, purchaseOutboundId, outboundNo, payload.getOutboundDt(),
                        detail.outboundDetailId, detail, requestRows);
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
        // 교착 방지: 되돌릴 재고 행을 고정 순서로 먼저 잠근다.
        stockRecorder.lockStock(tenantId, purchaseOutboundId, null);
        // 취소는 삭제가 아니라 사용여부 변경이므로 변경 이력은 수정(전/후 스냅샷)으로 기록한다.
        PurchaseOutboundVO before = getOutbound(tenantId, purchaseOutboundId);
        for (PurchaseOutboundDetailVO existing : existingList) {
            stockRecorder.reverseDetail(tenantId, userId, existing.getPurchaseOutboundDetailId());
        }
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

    /**
     * 의뢰마감, 불출요청일, LOT 품목, 의뢰 품목별 분할 행 합계의 잔량을 검증하고 LOT 번호를 채운다.
     */
    private void validateAgainstRequests(Long tenantId, List<PreparedDetail> details,
            Map<Long, PurchaseOutboundRequestRowVO> requestRows, LocalDate outboundDt) throws Exception {
        Map<Long, BigDecimal> sumByRequest = new LinkedHashMap<Long, BigDecimal>();
        Map<Long, PurchaseOutboundLotRefVO> lotCache = new HashMap<Long, PurchaseOutboundLotRefVO>();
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
            if (detail.lotId != null) {
                PurchaseOutboundLotRefVO lot = lotCache.get(detail.lotId);
                if (lot == null && !lotCache.containsKey(detail.lotId)) {
                    Map<String, Object> params = new HashMap<String, Object>();
                    params.put("tenantId", tenantId);
                    params.put("lotId", detail.lotId);
                    lot = outboundDAO.selectLotRef(params);
                    lotCache.put(detail.lotId, lot);
                }
                if (lot == null) {
                    throw badRequest("존재하지 않는 LOT입니다. (" + label + ")");
                }
                if (!Objects.equals(lot.getMaterialId(), row.getMaterialId())) {
                    throw badRequest("의뢰 품목과 다른 품목의 LOT입니다. (" + label + ")");
                }
                detail.lotNo = lot.getLotNo();
            }
            BigDecimal sum = sumByRequest.get(detail.requestDetailId);
            sumByRequest.put(detail.requestDetailId, sum == null ? detail.outboundQty : sum.add(detail.outboundQty));
        }
        for (Map.Entry<Long, BigDecimal> entry : sumByRequest.entrySet()) {
            PurchaseOutboundRequestRowVO row = requestRows.get(entry.getKey());
            BigDecimal other = row.getOtherOutboundQty() == null ? BigDecimal.ZERO : row.getOtherOutboundQty();
            BigDecimal remain = row.getRequestQty().subtract(other);
            if (entry.getValue().compareTo(remain) > 0) {
                String label = row.getRequestNo() + " " + row.getLineNo() + "행";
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

    private Long insertDetail(Long tenantId, Long outboundId, int lineNo, PreparedDetail detail, String userId)
            throws Exception {
        Map<String, Object> params = outboundParams(tenantId, outboundId);
        params.put("lineNo", lineNo);
        params.put("purchaseOutboundRequestDetailId", detail.requestDetailId);
        params.put("outboundQty", detail.outboundQty);
        params.put("warehouseId", detail.warehouseId);
        params.put("locationCode", detail.locationCode);
        params.put("lotId", detail.lotId);
        params.put("lotNo", detail.lotNo);
        params.put("remark", detail.remark);
        params.put("createdBy", userId);
        Long detailId = outboundDAO.insertOutboundDetail(params);
        if (detailId == null || detailId < 1L) {
            throw new IllegalStateException("자재출고 상세 저장에 실패했습니다.");
        }
        return detailId;
    }

    /** 재고를 바꾸기 전에 이 문서가 건드릴 현재고 행을 (창고, Location, 품목, LOT) 순으로 잠근다. */
    private void lockStockRows(Long tenantId, Long outboundId, List<PreparedDetail> details,
            Map<Long, PurchaseOutboundRequestRowVO> requestRows) throws Exception {
        List<StockUnitKeyVO> planned = new ArrayList<StockUnitKeyVO>();
        for (PreparedDetail detail : details) {
            PurchaseOutboundRequestRowVO row = requestRows.get(detail.requestDetailId);
            if (detail.lotId != null && row != null) {
                planned.add(new StockUnitKeyVO(detail.warehouseId, detail.locationCode, row.getMaterialId(),
                        detail.lotId));
            }
        }
        stockRecorder.lockStock(tenantId, outboundId, planned);
    }

    /** LOT가 지정된 행을 재고에서 뺀다(재고 연결 이전 행은 LOT가 없어 호출되지 않는다). */
    private void recordStock(Long tenantId, String userId, Long outboundId, String outboundNo, LocalDate outboundDt,
            Long detailId, PreparedDetail detail, Map<Long, PurchaseOutboundRequestRowVO> requestRows) throws Exception {
        if (detail.lotId == null) {
            return;
        }
        PurchaseOutboundRequestRowVO row = requestRows.get(detail.requestDetailId);
        stockRecorder.recordOutbound(tenantId, userId, outboundId, outboundNo, outboundDt, detailId,
                row.getMaterialId(), detail.warehouseId, detail.locationCode, detail.lotId, detail.outboundQty);
    }

    /** 행 입력을 검증하고 Location을 정한다. existingById가 있으면 수정, null이면 신규 등록이다. */
    private List<PreparedDetail> prepareDetails(Long tenantId, PurchaseOutboundSaveRequestVO payload,
            Map<Long, PurchaseOutboundDetailVO> existingById) throws Exception {
        DecimalPolicy decimalPolicy = DecimalPolicy.forModule("MATERIALS", systemPolicyService.getGridDecimals(tenantId),
                DecimalColumnContract.forDocument("materials.outbound"));
        boolean wms = locationService.isWmsEnabled(tenantId);
        List<PreparedDetail> prepared = new ArrayList<PreparedDetail>();
        Set<String> keys = new HashSet<String>();
        Map<Long, Boolean> warehouseChecked = new HashMap<Long, Boolean>();
        for (PurchaseOutboundDetailSaveRequestVO detail : payload.getDetails()) {
            if (detail == null || detail.getPurchaseOutboundRequestDetailId() == null
                    || detail.getPurchaseOutboundRequestDetailId() < 1L) {
                throw badRequest("출고할 의뢰 품목을 선택해 주세요.");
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
            BigDecimal qty = decimalPolicy.input("outboundQty", detail.getOutboundQty(), "출고수량");
            PurchaseOutboundDetailVO existing = detail.getPurchaseOutboundDetailId() == null || existingById == null
                    ? null : existingById.get(detail.getPurchaseOutboundDetailId());

            Long lotId = detail.getLotId();
            String location = null;
            if (lotId == null) {
                // LOT 없는 행은 재고 연결 이전 행을 그대로 둘 때만 허용한다(수량·창고를 바꾸려면 LOT 지정 필수).
                boolean legacy = existing != null && existing.getLotId() == null;
                if (!legacy) {
                    throw badRequest("출고 LOT를 선택해 주세요.");
                }
                if (existing.getOutboundQty() == null || qty.compareTo(existing.getOutboundQty()) != 0
                        || !Objects.equals(detail.getWarehouseId(), existing.getWarehouseId())) {
                    throw badRequest("재고 연결 이전 출고 행의 수량·창고를 바꾸려면 출고 LOT를 지정해 주세요.");
                }
            } else {
                if (lotId < 1L) {
                    throw badRequest("출고 LOT가 올바르지 않습니다.");
                }
                location = resolveLocation(tenantId, wms, detail, existing);
            }
            String key = detail.getPurchaseOutboundRequestDetailId() + "|" + detail.getWarehouseId() + "|"
                    + (location == null ? "-" : location) + "|" + lotId;
            if (!keys.add(key)) {
                throw badRequest("같은 의뢰 품목·창고·Location·LOT의 행이 중복되었습니다.");
            }
            prepared.add(new PreparedDetail(detail.getPurchaseOutboundDetailId(),
                    detail.getPurchaseOutboundRequestDetailId(), qty, detail.getWarehouseId(), location, lotId,
                    normalize(detail.getRemark())));
        }
        return prepared;
    }

    /** WMS 꺼짐이면 미지정(''), 켜짐이면 요청 Location(없으면 기존 행 값, 그것도 없으면 '')이며 창고에 있는 Location이어야 한다. */
    private String resolveLocation(Long tenantId, boolean wms, PurchaseOutboundDetailSaveRequestVO detail,
            PurchaseOutboundDetailVO existing) throws Exception {
        if (!wms) {
            return LocationService.UNASSIGNED;
        }
        String requested = detail.getLocationCode() == null ? null : detail.getLocationCode().trim();
        if (requested == null && existing != null && existing.getLocationCode() != null
                && Objects.equals(existing.getLotId(), detail.getLotId())
                && Objects.equals(existing.getWarehouseId(), detail.getWarehouseId())) {
            requested = existing.getLocationCode();
        }
        if (requested == null || requested.isEmpty()) {
            return LocationService.UNASSIGNED;
        }
        if (requested.length() > LOCATION_MAX_LENGTH) {
            throw badRequest("Location 코드는 " + LOCATION_MAX_LENGTH + "자 이내로 입력해 주세요.");
        }
        if (locationService.findLocation(tenantId, detail.getWarehouseId(), requested) == null) {
            throw badRequest("출고창고에 없는 Location입니다: " + requested);
        }
        return requested;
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
        Long sequence = idSequenceService.nextValueInNewTransaction(OUTBOUND_NO_GENERATOR_KEY, tenantId.toString(), dateKey);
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
        /** 재고 연결 이전 행을 그대로 둘 때만 null. */
        private final String locationCode;
        private final Long lotId;
        private final String remark;
        /** 검증 단계에서 LOT 마스터로 채운다. */
        private String lotNo;

        private PreparedDetail(Long outboundDetailId, Long requestDetailId, BigDecimal outboundQty,
                Long warehouseId, String locationCode, Long lotId, String remark) {
            this.outboundDetailId = outboundDetailId;
            this.requestDetailId = requestDetailId;
            this.outboundQty = outboundQty;
            this.warehouseId = warehouseId;
            this.locationCode = locationCode;
            this.lotId = lotId;
            this.remark = remark;
        }

        /** 재고에 영향을 주는 값(수량·창고·Location·LOT)이 기존 행과 다른가. */
        /** 창고·Location·LOT 중 하나라도 바뀌었는지(수량만 바뀐 경우는 제외). */
        private boolean stockPlaceChanged(PurchaseOutboundDetailVO existing) {
            return !Objects.equals(warehouseId, existing.getWarehouseId())
                    || !Objects.equals(locationCode, existing.getLocationCode())
                    || !Objects.equals(lotId, existing.getLotId());
        }

        private boolean stockKeyChanged(PurchaseOutboundDetailVO existing) {
            return existing.getOutboundQty() == null || outboundQty.compareTo(existing.getOutboundQty()) != 0
                    || !Objects.equals(warehouseId, existing.getWarehouseId())
                    || !Objects.equals(locationCode, existing.getLocationCode())
                    || !Objects.equals(lotId, existing.getLotId());
        }

        private boolean sameAs(PurchaseOutboundDetailVO existing) {
            return !stockKeyChanged(existing) && Objects.equals(remark, normalize(existing.getRemark()));
        }
    }
}
