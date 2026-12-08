package egovframework.let.materials.stock.opening.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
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

import egovframework.com.cmm.DecimalColumnContract;
import egovframework.com.cmm.DecimalPolicy;
import egovframework.let.co.master.location.service.LocationService;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.lot.domain.model.MaterialLotVO;
import egovframework.let.materials.lot.service.LotIssueOrder;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningDetailSaveRequestVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningDetailVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningImportResultRowVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningImportRowVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningSaveRequestVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningStatusSearchVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningStatusVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningVO;
import egovframework.let.materials.stock.opening.domain.repository.StockOpeningDAO;
import egovframework.let.materials.stock.opening.service.StockOpeningService;
import egovframework.let.stock.ledger.domain.model.StockUnitKeyVO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

/**
 * 기초재고 검증, 채번, LOT 발급, 재고 반영 및 저장을 처리하는 서비스 구현 클래스.
 * 재고(수불 이력·현재고)는 StockOpeningStockRecorder → StockLedgerService로만 바꾼다.
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Service("stockOpeningService")
public class StockOpeningServiceImpl extends EgovAbstractServiceImpl implements StockOpeningService {

    static final String NO_GENERATOR_KEY = "STOCK_OPENING_NO";
    static final String NO_PREFIX = "SB";
    static final int MAX_ROWS = 1000;
    private static final int NO_MAX_LENGTH = 30;
    private static final int REMARK_MAX_LENGTH = 500;

    private final StockOpeningDAO openingDAO;
    private final IdSequenceService idSequenceService;
    private final SystemPolicyService systemPolicyService;
    private final SystemChangeHistoryService changeHistory;
    private final LocationService locationService;
    private final StockOpeningStockRecorder stockRecorder;

    public StockOpeningServiceImpl(StockOpeningDAO openingDAO, IdSequenceService idSequenceService,
            SystemPolicyService systemPolicyService, SystemChangeHistoryService changeHistory,
            LocationService locationService, StockOpeningStockRecorder stockRecorder) {
        this.openingDAO = openingDAO;
        this.idSequenceService = idSequenceService;
        this.systemPolicyService = systemPolicyService;
        this.changeHistory = changeHistory;
        this.locationService = locationService;
        this.stockRecorder = stockRecorder;
    }

    @Override
    public List<StockOpeningStatusVO> listStatus(Long tenantId, StockOpeningStatusSearchVO search) throws Exception {
        requireTenant(tenantId);
        if (search == null) {
            throw badRequest("기준일 기간을 입력해 주세요.");
        }
        LocalDate from = parseDate(search.getOpeningDtFrom(), "기준일 시작일");
        LocalDate to = parseDate(search.getOpeningDtTo(), "기준일 종료일");
        if (from == null || to == null) {
            throw badRequest("기준일 기간을 입력해 주세요.");
        }
        if (from.isAfter(to)) {
            throw badRequest("기준일 시작일은 종료일보다 늦을 수 없습니다.");
        }
        String status = normalize(search.getStatus());
        status = status == null ? "ACTIVE" : status.toUpperCase(Locale.ROOT);
        if (!"ACTIVE".equals(status) && !"CANCELED".equals(status) && !"ALL".equals(status)) {
            throw badRequest("상태 조건이 올바르지 않습니다.");
        }
        Map<String, Object> params = tenantParams(tenantId);
        params.put("openingDtFrom", from.toString());
        params.put("openingDtTo", to.toString());
        params.put("status", status);
        params.put("keyword", normalize(search.getKeyword()));
        return openingDAO.selectStatusList(params);
    }

    @Override
    public StockOpeningVO getOpening(Long tenantId, Long stockOpeningId) throws Exception {
        requireTenant(tenantId);
        if (stockOpeningId == null || stockOpeningId < 1L) {
            throw notFound();
        }
        Map<String, Object> params = openingParams(tenantId, stockOpeningId);
        StockOpeningVO opening = openingDAO.selectHeader(params);
        if (opening == null) {
            throw notFound();
        }
        opening.setDetails(openingDAO.selectDetails(params));
        return opening;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public StockOpeningVO createOpening(Long tenantId, String userId, StockOpeningSaveRequestVO payload)
            throws Exception {
        requirePrincipal(tenantId, userId);
        validateHeader(payload);
        List<PreparedRow> rows = prepareRows(tenantId, payload, null);

        String openingNo = generateOpeningNo(tenantId, payload.getOpeningDt());
        Map<String, Object> header = tenantParams(tenantId);
        header.put("openingNo", openingNo);
        header.put("openingDt", payload.getOpeningDt());
        header.put("remark", normalize(payload.getRemark()));
        header.put("createdBy", userId);
        Long openingId = openingDAO.insertHeader(header);
        if (openingId == null || openingId < 1L) {
            throw new IllegalStateException("기초재고 헤더 저장에 실패했습니다.");
        }
        // 교착 방지: 새 행의 LOT를 품목 ID 순으로 먼저 발급하고 현재고 행을 고정 순서로 잠근 뒤 저장한다.
        stockRecorder.lockStock(tenantId, null,
                issueNewLots(tenantId, userId, payload.getOpeningDt(), rows));
        int lineNo = 1;
        for (PreparedRow row : rows) {
            insertRow(tenantId, userId, openingId, openingNo, payload.getOpeningDt(), lineNo++, row);
        }
        StockOpeningVO created = getOpening(tenantId, openingId);
        // 업무 변경 이력(실패해도 예외를 던지지 않음). 쓰기가 모두 끝난 뒤 마지막에 기록한다.
        changeHistory.recordCreate(ChangeDoc.STOCK_OPENING, tenantId, userId, openingId, openingNo, created);
        return created;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public StockOpeningVO updateOpening(Long tenantId, String userId, Long stockOpeningId,
            StockOpeningSaveRequestVO payload) throws Exception {
        requirePrincipal(tenantId, userId);
        validateHeader(payload);
        StockOpeningVO locked = lockEditable(tenantId, stockOpeningId);
        Map<Long, StockOpeningDetailVO> existingById = new LinkedHashMap<Long, StockOpeningDetailVO>();
        for (StockOpeningDetailVO existing : openingDAO.selectDetails(openingParams(tenantId, stockOpeningId))) {
            existingById.put(existing.getStockOpeningDetailId(), existing);
        }
        List<PreparedRow> rows = prepareRows(tenantId, payload, existingById);

        // 변경 이력의 수정 전 스냅샷(헤더+상세). 쓰기 전에 읽어 둔다.
        StockOpeningVO before = getOpening(tenantId, stockOpeningId);
        String openingNo = locked.getOpeningNo();
        boolean dateChanged = !Objects.equals(locked.getOpeningDt(), payload.getOpeningDt());

        Map<String, Object> header = openingParams(tenantId, stockOpeningId);
        header.put("openingDt", payload.getOpeningDt());
        header.put("remark", normalize(payload.getRemark()));
        header.put("updatedBy", userId);
        if (openingDAO.updateHeader(header) != 1) {
            throw notFound();
        }

        Set<Long> keptIds = new HashSet<Long>();
        List<StockUnitKeyVO> plannedKeys = new ArrayList<StockUnitKeyVO>();
        for (PreparedRow row : rows) {
            if (row.existing != null) {
                keptIds.add(row.existing.getStockOpeningDetailId());
                plannedKeys.add(StockUnitKeyVO.relocation(row.existing.getStockOpeningDetailId(), row.warehouseId,
                        row.locationCode));
            }
        }
        // 교착 방지: 새 행의 LOT를 품목 ID 순으로 먼저 발급하고, 기존 문서가 건드린 재고 행·옮겨 갈 행·새 행을 한꺼번에
        // 고정 순서로 먼저 잠근다.
        plannedKeys.addAll(issueNewLots(tenantId, userId, payload.getOpeningDt(), rows));
        stockRecorder.lockStock(tenantId, stockOpeningId, plannedKeys);
        for (Long existingId : existingById.keySet()) {
            if (!keptIds.contains(existingId)) {
                Map<String, Object> deleteParams = openingParams(tenantId, stockOpeningId);
                deleteParams.put("stockOpeningDetailId", existingId);
                if (openingDAO.deleteDetail(deleteParams) != 1) {
                    throw concurrentChange();
                }
                stockRecorder.reverseDetail(tenantId, userId, existingId);
            }
        }
        // 순번 유일 제약 때문에 남은 행의 순번을 먼저 밀어 둔 뒤 최종 순번을 다시 매긴다.
        if (!keptIds.isEmpty()) {
            openingDAO.shiftDetailLineNos(openingParams(tenantId, stockOpeningId));
        }
        int lineNo = 1;
        for (PreparedRow row : rows) {
            int currentLine = lineNo++;
            if (row.existing == null) {
                insertRow(tenantId, userId, stockOpeningId, openingNo, payload.getOpeningDt(), currentLine, row);
                continue;
            }
            StockOpeningDetailVO existing = row.existing;
            Map<String, Object> params = openingParams(tenantId, stockOpeningId);
            params.put("stockOpeningDetailId", existing.getStockOpeningDetailId());
            params.put("lineNo", currentLine);
            params.put("warehouseId", row.warehouseId);
            params.put("locationCode", row.locationCode);
            params.put("openingQty", row.qty);
            params.put("remark", row.remark);
            params.put("updatedBy", userId);
            if (openingDAO.updateDetail(params) != 1) {
                throw concurrentChange();
            }
            boolean changed = dateChanged
                    || existing.getOpeningQty() == null || existing.getOpeningQty().compareTo(row.qty) != 0
                    || !Objects.equals(existing.getWarehouseId(), row.warehouseId)
                    || !Objects.equals(nullToEmpty(existing.getLocationCode()), row.locationCode);
            if (changed) {
                stockRecorder.repostDetail(tenantId, userId, stockOpeningId, openingNo, payload.getOpeningDt(),
                        existing.getStockOpeningDetailId(), row.materialId, row.warehouseId, row.locationCode, row.qty);
            }
        }
        StockOpeningVO updated = getOpening(tenantId, stockOpeningId);
        changeHistory.recordUpdate(ChangeDoc.STOCK_OPENING, tenantId, userId, stockOpeningId, openingNo, before,
                updated);
        return updated;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void cancelOpening(Long tenantId, String userId, Long stockOpeningId) throws Exception {
        requirePrincipal(tenantId, userId);
        lockEditable(tenantId, stockOpeningId);
        // 취소는 삭제가 아니라 사용여부 변경이므로 변경 이력은 수정(전/후 스냅샷)으로 기록한다.
        StockOpeningVO before = getOpening(tenantId, stockOpeningId);
        // 교착 방지: 되돌릴 재고 행을 고정 순서로 먼저 잠근다.
        stockRecorder.lockStock(tenantId, stockOpeningId, null);
        for (StockOpeningDetailVO detail : before.getDetails()) {
            stockRecorder.reverseDetail(tenantId, userId, detail.getStockOpeningDetailId());
        }
        Map<String, Object> params = openingParams(tenantId, stockOpeningId);
        params.put("updatedBy", userId);
        if (openingDAO.cancelHeader(params) != 1) {
            throw notFound();
        }
        StockOpeningVO canceled = getOpening(tenantId, stockOpeningId);
        changeHistory.recordUpdate(ChangeDoc.STOCK_OPENING, tenantId, userId, stockOpeningId, canceled.getOpeningNo(),
                before, canceled);
    }

    @Override
    public List<StockOpeningImportResultRowVO> validateImport(Long tenantId, List<StockOpeningImportRowVO> rows)
            throws Exception {
        requireTenant(tenantId);
        if (rows == null || rows.isEmpty()) {
            throw badRequest("검증할 행이 없습니다.");
        }
        if (rows.size() > MAX_ROWS) {
            throw badRequest("한 번에 " + MAX_ROWS + "행까지 업로드할 수 있습니다.");
        }
        boolean wms = locationService.isWmsEnabled(tenantId);
        DecimalPolicy decimalPolicy = decimalPolicy(tenantId);
        Map<String, StockOpeningImportResultRowVO> materials = new HashMap<String, StockOpeningImportResultRowVO>();
        Map<String, StockOpeningImportResultRowVO> warehouses = new HashMap<String, StockOpeningImportResultRowVO>();
        Set<String> seenKeys = new HashSet<String>();
        List<StockOpeningImportResultRowVO> results = new ArrayList<StockOpeningImportResultRowVO>();
        for (StockOpeningImportRowVO row : rows) {
            StockOpeningImportResultRowVO result = new StockOpeningImportResultRowVO();
            results.add(result);
            if (row == null) {
                result.getErrors().add("행 정보가 올바르지 않습니다.");
                continue;
            }
            result.setSourceRowNumber(row.getSourceRowNumber());
            StockOpeningImportResultRowVO material = resolveMaterial(tenantId, row, result, materials);
            StockOpeningImportResultRowVO warehouse = resolveWarehouse(tenantId, row, result, warehouses);
            parseQuantity(row.getOpeningQty(), decimalPolicy, result.getErrors());
            LocalDate manufactureDt = parseManufactureDate(row.getManufactureDt(), result.getErrors());
            if (row.getRemark() != null && row.getRemark().trim().length() > REMARK_MAX_LENGTH) {
                result.getErrors().add("비고는 " + REMARK_MAX_LENGTH + "자 이내로 입력해 주세요.");
            }
            if (material != null && warehouse != null) {
                try {
                    String requested = normalize(row.getLocationCode());
                    String location = locationService.resolveInboundLocation(tenantId, wms,
                            warehouse.getWarehouseId(), material.getMaterialId(), requested, null, null);
                    result.setLocationCode(location);
                    String key = warehouse.getWarehouseId() + "|" + location + "|" + material.getMaterialId() + "|"
                            + (manufactureDt == null ? "" : manufactureDt.toString());
                    if (!seenKeys.add(key)) {
                        result.getErrors().add("같은 창고·Location·품목·제조일의 행이 엑셀 안에서 중복되었습니다.");
                    }
                } catch (ResponseStatusException ex) {
                    result.getErrors().add(ex.getReason() == null ? "Location이 올바르지 않습니다." : ex.getReason());
                }
            }
        }
        return results;
    }

    private StockOpeningImportResultRowVO resolveMaterial(Long tenantId, StockOpeningImportRowVO row,
            StockOpeningImportResultRowVO result, Map<String, StockOpeningImportResultRowVO> cache) throws Exception {
        String code = normalize(row.getMaterialCode());
        if (code == null) {
            result.getErrors().add("품목코드를 입력해 주세요.");
            return null;
        }
        StockOpeningImportResultRowVO material;
        if (cache.containsKey(code)) {
            material = cache.get(code);
        } else {
            Map<String, Object> params = tenantParams(tenantId);
            params.put("code", code);
            material = openingDAO.selectMaterialByCode(params);
            cache.put(code, material);
        }
        if (material == null) {
            result.getErrors().add("존재하지 않는 품목코드입니다.");
            return null;
        }
        result.setMaterialId(material.getMaterialId());
        result.setMaterialCode(material.getMaterialCode());
        result.setMaterialName(material.getMaterialName());
        result.setMaterialSpec(material.getMaterialSpec());
        result.setUnit(material.getUnit());
        result.setLotManagementAt(material.getLotManagementAt());
        return material;
    }

    private StockOpeningImportResultRowVO resolveWarehouse(Long tenantId, StockOpeningImportRowVO row,
            StockOpeningImportResultRowVO result, Map<String, StockOpeningImportResultRowVO> cache) throws Exception {
        String code = normalize(row.getWarehouseCode());
        if (code == null) {
            result.getErrors().add("창고코드를 입력해 주세요.");
            return null;
        }
        StockOpeningImportResultRowVO warehouse;
        if (cache.containsKey(code)) {
            warehouse = cache.get(code);
        } else {
            Map<String, Object> params = tenantParams(tenantId);
            params.put("code", code);
            warehouse = openingDAO.selectWarehouseByCode(params);
            cache.put(code, warehouse);
        }
        if (warehouse == null) {
            result.getErrors().add("존재하지 않거나 사용할 수 없는 창고코드입니다.");
            return null;
        }
        result.setWarehouseId(warehouse.getWarehouseId());
        result.setWarehouseCode(warehouse.getWarehouseCode());
        result.setWarehouseName(warehouse.getWarehouseName());
        return warehouse;
    }

    private LocalDate parseManufactureDate(String text, List<String> errors) {
        String value = normalize(text);
        if (value == null) {
            return null;
        }
        try {
            LocalDate date = LocalDate.parse(value);
            if (date.isAfter(LocalDate.now())) {
                errors.add("제조일은 오늘보다 늦을 수 없습니다.");
            }
            return date;
        } catch (DateTimeParseException ex) {
            errors.add("제조일은 yyyy-MM-dd 형식이어야 합니다.");
            return null;
        }
    }

    private void parseQuantity(String text, DecimalPolicy decimalPolicy, List<String> errors) {
        String value = normalize(text);
        if (value == null) {
            errors.add("수량을 입력해 주세요.");
            return;
        }
        BigDecimal qty;
        try {
            qty = new BigDecimal(value);
        } catch (NumberFormatException ex) {
            errors.add("수량은 숫자여야 합니다.");
            return;
        }
        if (qty.signum() <= 0) {
            errors.add("수량은 0보다 커야 합니다.");
            return;
        }
        try {
            decimalPolicy.input("openingQty", qty, "기초재고수량");
        } catch (ResponseStatusException ex) {
            errors.add(ex.getReason() == null ? "수량 형식이 올바르지 않습니다." : ex.getReason());
        }
    }

    /** 정상 기초재고 헤더를 잠근다. 없거나 이미 취소됐으면 404. */
    private StockOpeningVO lockEditable(Long tenantId, Long stockOpeningId) throws Exception {
        if (stockOpeningId == null || stockOpeningId < 1L) {
            throw notFound();
        }
        StockOpeningVO locked = openingDAO.selectHeaderForUpdate(openingParams(tenantId, stockOpeningId));
        if (locked == null) {
            throw notFound();
        }
        return locked;
    }

    /**
     * 새 행(기존 행이 아닌 것)의 LOT를 품목 ID 순으로 발급해 row.lot에 담고, 잠글 현재고 키를 돌려준다.
     * 미관리 품목 고정 LOT·현재고 행은 문서끼리 공유되므로 발급·잠금 순서를 모든 문서에서 같게 한다.
     */
    private List<StockUnitKeyVO> issueNewLots(Long tenantId, String userId, LocalDate openingDt,
            List<PreparedRow> rows) throws Exception {
        List<PreparedRow> newRows = new ArrayList<PreparedRow>();
        List<Long> materialIds = new ArrayList<Long>();
        for (PreparedRow row : rows) {
            if (row.existing == null) {
                newRows.add(row);
                materialIds.add(row.materialId);
            }
        }
        List<StockUnitKeyVO> keys = new ArrayList<StockUnitKeyVO>();
        for (Integer index : LotIssueOrder.byMaterialId(materialIds)) {
            PreparedRow row = newRows.get(index.intValue());
            row.lot = stockRecorder.issueLot(tenantId, userId, row.materialId, row.manufactureDt, openingDt);
        }
        for (PreparedRow row : newRows) {
            keys.add(new StockUnitKeyVO(row.warehouseId, row.locationCode, row.materialId, row.lot.getLotId()));
        }
        return keys;
    }

    private void insertRow(Long tenantId, String userId, Long openingId, String openingNo, LocalDate openingDt,
            int lineNo, PreparedRow row) throws Exception {
        MaterialLotVO lot = row.lot;
        Map<String, Object> params = openingParams(tenantId, openingId);
        params.put("lineNo", lineNo);
        params.put("materialId", row.materialId);
        params.put("warehouseId", row.warehouseId);
        params.put("locationCode", row.locationCode);
        params.put("openingQty", row.qty);
        params.put("manufactureDt", row.manufactureDt == null ? null : row.manufactureDt.toString());
        params.put("expireDt", lot.getExpireDt() == null ? null : lot.getExpireDt().toString());
        params.put("lotId", lot.getLotId());
        params.put("lotNo", lot.getLotNo());
        params.put("remark", row.remark);
        params.put("createdBy", userId);
        Long detailId = openingDAO.insertDetail(params);
        if (detailId == null || detailId < 1L) {
            throw new IllegalStateException("기초재고 상세 저장에 실패했습니다.");
        }
        stockRecorder.recordOpening(tenantId, userId, openingId, openingNo, openingDt, detailId, row.materialId,
                row.warehouseId, row.locationCode, row.qty, lot.getLotId());
    }

    /** 행 입력을 검증하고 Location을 정한다. existingById가 있으면 수정, null이면 신규 등록이다. */
    private List<PreparedRow> prepareRows(Long tenantId, StockOpeningSaveRequestVO payload,
            Map<Long, StockOpeningDetailVO> existingById) throws Exception {
        boolean wms = locationService.isWmsEnabled(tenantId);
        DecimalPolicy decimalPolicy = decimalPolicy(tenantId);
        Map<Long, Boolean> materialChecked = new HashMap<Long, Boolean>();
        Map<Long, Boolean> warehouseChecked = new HashMap<Long, Boolean>();
        Set<Long> usedIds = new HashSet<Long>();
        Set<String> keys = new HashSet<String>();
        List<PreparedRow> prepared = new ArrayList<PreparedRow>();
        int index = 0;
        for (StockOpeningDetailSaveRequestVO detail : payload.getDetails()) {
            index++;
            String label = index + "행";
            if (detail == null) {
                throw badRequest("기초재고 상세 정보가 올바르지 않습니다. (" + label + ")");
            }
            StockOpeningDetailVO existing = null;
            if (detail.getStockOpeningDetailId() != null) {
                existing = existingById == null ? null : existingById.get(detail.getStockOpeningDetailId());
                if (existing == null || !usedIds.add(detail.getStockOpeningDetailId())) {
                    throw badRequest("기초재고 상세 정보가 올바르지 않습니다. 화면을 다시 조회해 주세요. (" + label + ")");
                }
            }
            Long materialId = detail.getMaterialId();
            LocalDate manufactureDt = detail.getManufactureDt();
            if (existing != null) {
                if (materialId != null && !materialId.equals(existing.getMaterialId())) {
                    throw badRequest("저장된 행의 품목은 변경할 수 없습니다. 행을 빼고 새로 추가해 주세요. (" + label + ")");
                }
                materialId = existing.getMaterialId();
                if (!Objects.equals(manufactureDt, existing.getManufactureDt())) {
                    throw badRequest("저장된 행의 제조일은 변경할 수 없습니다. 행을 빼고 새로 추가해 주세요. (" + label + ")");
                }
            } else {
                if (materialId == null || materialId < 1L) {
                    throw badRequest("품목을 선택해 주세요. (" + label + ")");
                }
                if (!usableMaterial(tenantId, materialId, materialChecked)) {
                    throw badRequest("사용할 수 없는 품목입니다. (" + label + ")");
                }
            }
            if (detail.getWarehouseId() == null || detail.getWarehouseId() < 1L) {
                throw badRequest("창고를 선택해 주세요. (" + label + ")");
            }
            if (!usableWarehouse(tenantId, detail.getWarehouseId(), warehouseChecked)) {
                throw badRequest("사용할 수 없는 창고입니다. (" + label + ")");
            }
            if (detail.getOpeningQty() == null || detail.getOpeningQty().signum() <= 0) {
                throw badRequest("기초재고 수량은 0보다 커야 합니다. (" + label + ")");
            }
            BigDecimal qty = decimalPolicy.input("openingQty", detail.getOpeningQty(), "기초재고수량");
            if (manufactureDt != null && manufactureDt.isAfter(payload.getOpeningDt())) {
                throw badRequest("제조일은 기준일보다 늦을 수 없습니다. (" + label + ")");
            }
            validateText(detail.getRemark(), REMARK_MAX_LENGTH, "비고");
            String requestedLocation = detail.getLocationCode() == null ? null : detail.getLocationCode().trim();
            String location = locationService.resolveInboundLocation(tenantId, wms, detail.getWarehouseId(), materialId,
                    requestedLocation, existing == null ? null : existing.getWarehouseId(),
                    existing == null ? null : existing.getLocationCode());
            String key = detail.getWarehouseId() + "|" + location + "|" + materialId + "|"
                    + (manufactureDt == null ? "" : manufactureDt.toString());
            if (!keys.add(key)) {
                throw badRequest("같은 창고·Location·품목·제조일의 행이 중복되었습니다. (" + label + ")");
            }
            prepared.add(new PreparedRow(existing, materialId, detail.getWarehouseId(), location, qty, manufactureDt,
                    normalize(detail.getRemark())));
        }
        return prepared;
    }

    private boolean usableMaterial(Long tenantId, Long materialId, Map<Long, Boolean> cache) throws Exception {
        Boolean usable = cache.get(materialId);
        if (usable == null) {
            Map<String, Object> params = tenantParams(tenantId);
            params.put("id", materialId);
            usable = openingDAO.existsMaterial(params);
            cache.put(materialId, usable);
        }
        return usable;
    }

    private boolean usableWarehouse(Long tenantId, Long warehouseId, Map<Long, Boolean> cache) throws Exception {
        Boolean usable = cache.get(warehouseId);
        if (usable == null) {
            Map<String, Object> params = tenantParams(tenantId);
            params.put("id", warehouseId);
            usable = openingDAO.existsWarehouse(params);
            cache.put(warehouseId, usable);
        }
        return usable;
    }

    private void validateHeader(StockOpeningSaveRequestVO payload) {
        if (payload == null || payload.getOpeningDt() == null) {
            throw badRequest("기준일을 입력해 주세요.");
        }
        if (payload.getOpeningDt().isAfter(LocalDate.now())) {
            throw badRequest("기준일은 오늘보다 늦을 수 없습니다.");
        }
        if (payload.getDetails() == null || payload.getDetails().isEmpty()) {
            throw badRequest("상세 품목을 입력해 주세요.");
        }
        if (payload.getDetails().size() > MAX_ROWS) {
            throw badRequest("한 문서에는 " + MAX_ROWS + "행까지 입력할 수 있습니다.");
        }
        validateText(payload.getRemark(), REMARK_MAX_LENGTH, "비고");
    }

    private String generateOpeningNo(Long tenantId, LocalDate openingDt) throws Exception {
        String dateKey = openingDt.toString().replace("-", "");
        Long sequence = idSequenceService.nextValueInNewTransaction(NO_GENERATOR_KEY, tenantId.toString(), dateKey);
        if (sequence == null || sequence < 1L) {
            throw new IllegalStateException("기초재고번호를 생성할 수 없습니다.");
        }
        String openingNo = String.format(Locale.ROOT, "%s-%s-%04d", NO_PREFIX, dateKey, sequence);
        if (openingNo.length() > NO_MAX_LENGTH) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "기초재고번호를 생성할 수 없습니다.");
        }
        return openingNo;
    }

    private DecimalPolicy decimalPolicy(Long tenantId) throws Exception {
        return DecimalPolicy.forModule("MATERIALS", systemPolicyService.getGridDecimals(tenantId),
                DecimalColumnContract.forDocument("materials.stockOpening"));
    }

    private LocalDate parseDate(String text, String label) {
        String value = normalize(text);
        if (value == null) {
            return null;
        }
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException ex) {
            throw badRequest(label + " 형식이 올바르지 않습니다.");
        }
    }

    private void requirePrincipal(Long tenantId, String userId) {
        if (tenantId == null || tenantId < 1L || !StringUtils.hasText(userId)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private void requireTenant(Long tenantId) {
        if (tenantId == null || tenantId < 1L) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private void validateText(String value, int maxLength, String label) {
        if (value != null && value.trim().length() > maxLength) {
            throw badRequest(label + "는 " + maxLength + "자 이내로 입력해 주세요.");
        }
    }

    private Map<String, Object> tenantParams(Long tenantId) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        return params;
    }

    private Map<String, Object> openingParams(Long tenantId, Long stockOpeningId) {
        Map<String, Object> params = tenantParams(tenantId);
        params.put("stockOpeningId", stockOpeningId);
        return params;
    }

    private static String normalize(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "기초재고를 찾을 수 없거나 이미 취소되었습니다.");
    }

    private ResponseStatusException concurrentChange() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "기초재고 상세가 동시에 변경되었습니다. 다시 조회해 주세요.");
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static final class PreparedRow {
        private final StockOpeningDetailVO existing;
        private final Long materialId;
        private final Long warehouseId;
        private final String locationCode;
        private final BigDecimal qty;
        private final LocalDate manufactureDt;
        /** 새 행이 쓸 LOT. 저장 전에 품목 ID 순으로 먼저 발급한다(교착 방지). 기존 행은 null. */
        private MaterialLotVO lot;
        private final String remark;

        private PreparedRow(StockOpeningDetailVO existing, Long materialId, Long warehouseId, String locationCode,
                BigDecimal qty, LocalDate manufactureDt, String remark) {
            this.existing = existing;
            this.materialId = materialId;
            this.warehouseId = warehouseId;
            this.locationCode = locationCode;
            this.qty = qty;
            this.manufactureDt = manufactureDt;
            this.remark = remark;
        }
    }
}
