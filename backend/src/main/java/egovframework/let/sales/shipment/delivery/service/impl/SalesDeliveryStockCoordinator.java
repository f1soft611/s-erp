package egovframework.let.sales.shipment.delivery.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Supplier;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.DecimalPolicy;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStockProcessRequestVO;
import egovframework.let.sales.shipment.delivery.domain.repository.SalesDeliveryDAO;
import egovframework.let.stock.ledger.domain.model.StockUnitKeyVO;

/**
 * 납품(출하) 저장·삭제·재고 처리의 재고 단계(검증 → 잠금 → 판정 → LOT 행·수불 기록 → 반대분개)를 맡는다.
 * 사양서 docs/spec/20261210/20261210_001_납품재고연계후속_상세사양서.md 2절(D), 20261209_004 3.3·3.4절.
 * <p>클래스 이름이 *Impl이 아니어서 전역 트랜잭션 Advisor 대상이 아니며, 호출한 납품 서비스 트랜잭션에 그대로 참여한다
 * ({@link SalesDeliveryStockRecorder}와 같은 방식). 호출 순서(잠금 → 판정 → 저장 → 기록 → 수량 → 이력)는 서비스가 조립한다.</p>
 */
@Component("salesDeliveryStockCoordinator")
public class SalesDeliveryStockCoordinator {
    static final String STOCK_NA = "NA";
    static final String STOCK_APPLIED = "APPLIED";
    static final String STOCK_PENDING = "PENDING";
    /** 재고 부족 409 응답 접두어. 화면은 이 표시로 "재고 미처리로 저장" 확인창을 띄운다. */
    static final String STOCK_CONFIRM_MARKER = "[STOCK_PENDING_CONFIRM_REQUIRED]";

    private final SalesDeliveryDAO salesDeliveryDAO;
    private final SalesDeliveryStockRecorder stockRecorder;

    public SalesDeliveryStockCoordinator(SalesDeliveryDAO salesDeliveryDAO, SalesDeliveryStockRecorder stockRecorder) {
        this.salesDeliveryDAO = salesDeliveryDAO;
        this.stockRecorder = stockRecorder;
    }

    // ---- 등록·수정 저장의 재고 단계

    /**
     * 등록: 새 키를 정렬 순서로 잠그고(키가 없으면 생략) 상세별 가용을 판정한다. 저장·수불 기록보다 먼저 호출한다.
     */
    void lockAndDecideCreate(Long tenantId, List<StockTarget> details, List<StockLine> stock) throws Exception {
        List<StockUnitKeyVO> planned = plannedKeys(details, stock);
        if (!planned.isEmpty()) {
            stockRecorder.lockStock(tenantId, null, planned);
        }
        decideStock(tenantId, details, stock, null, noUsage());
    }

    /**
     * 수정: 재고 작업(반대분개·새 출고)이 있을 때만 이 납품이 이미 건드린 키와 새 키를 정렬 순서로 먼저 잠근다.
     * 제외 원천 가용은 보존 행 출고까지 되돌린 값이므로 보존 LOT를 누적 사용량에 먼저 넣고 판정한다.
     */
    void lockAndDecideUpdate(Long tenantId, Long salesDeliveryId, List<StockTarget> details, List<StockLine> stock,
            List<SalesDeliveryDetailVO> matched, List<SalesDeliveryDetailVO> removed) throws Exception {
        if (hasStockWork(matched, removed, stock)) {
            stockRecorder.lockStock(tenantId, salesDeliveryId, plannedKeys(details, stock));
        }
        decideStock(tenantId, details, stock, salesDeliveryId, keptUsage(details, stock));
    }

    /** 수정: 변경·삭제 상세의 반영 완료 LOT 수불만 반대분개(재고 복원)한다. 보존 행과 미처리 상세는 되돌릴 수불이 없다. */
    void reverseLeaving(Long tenantId, String userId, List<SalesDeliveryDetailVO> matched,
            List<SalesDeliveryDetailVO> removed, List<StockLine> stock, List<SalesDeliveryLotVO> oldLots)
            throws Exception {
        reverseAppliedLots(tenantId, userId, rowsLeavingStock(matched, removed, stock), oldLots);
    }

    /** 삭제: 교착 방지를 위해 되돌릴 현재고 행을 정렬 순서로 먼저 잠근 뒤 반영 완료 LOT만 반대분개한다(원 수불일 마감 검사 포함). */
    void reverseForDelete(Long tenantId, String userId, Long salesDeliveryId, List<SalesDeliveryDetailVO> details,
            List<SalesDeliveryLotVO> lots) throws Exception {
        if (details != null && hasAppliedStock(details)) {
            stockRecorder.lockStock(tenantId, salesDeliveryId, null);
            reverseAppliedLots(tenantId, userId, details, lots);
        }
    }

    // ---- 재고 처리(stock-process)

    /**
     * 미처리 상세를 재고 처리한다. 창고·LOT만 받고 수량은 저장값을 쓴다. 상세 검증 → 잠금 → 판정(동의 없음, 부족 409)
     * → 상세 창고·상태 갱신 → LOT 행·수불 기록(수불 일자 = 재고 처리일).
     * @param today 재고 처리일(서비스의 today(); 판정 뒤에 읽어 기존과 같은 시점을 쓴다)
     */
    void processPending(Long tenantId, String userId, Long salesDeliveryId, String deliveryNo,
            List<SalesDeliveryDetailVO> current, SalesDeliveryStockProcessRequestVO payload,
            DecimalPolicy decimalPolicy, Supplier<LocalDate> today) throws Exception {
        Map<Long, SalesDeliveryDetailVO> byId = new HashMap<Long, SalesDeliveryDetailVO>();
        if (current != null) {
            for (SalesDeliveryDetailVO detail : current) {
                byId.put(detail.getSalesDeliveryDetailId(), detail);
            }
        }
        List<StockTarget> targets = new ArrayList<StockTarget>();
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
            targets.add(new StockTarget(stored.getSalesDeliveryDetailId(), stored.getMaterialId(),
                    stored.getDeliveryQty()));
            requireUsableWarehouse(tenantId, request.getWarehouseId(), index + "번째 상세");
            stock.add(new StockLine(validWarehouse(request.getWarehouseId()), normalizeLots(request.getWarehouseId(),
                    request.getLots(), stored.getDeliveryQty(), decimalPolicy, index + "번째 상세")));
        }
        stockRecorder.lockStock(tenantId, salesDeliveryId, plannedKeys(targets, stock));
        // 이 경로는 동의 없이 부족하면 409. 같은 납품의 다른 반영 행은 되돌리지 않으므로 제외 원천 없이 판정한다.
        decideStock(tenantId, targets, stock, null, noUsage());
        LocalDate processedDt = today.get();
        LocalDateTime processedAt = LocalDateTime.now();
        DeliveryRef ref = new DeliveryRef(tenantId, userId, salesDeliveryId, deliveryNo, processedDt);
        for (int i = 0; i < targets.size(); i++) {
            StockTarget target = targets.get(i);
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
    }

    // ---- 수정 저장의 재고 분류 (사양서 20261210_001 1.4·1.5절)

    /**
     * 보존(KEEP) 판정: 기존 반영 행이고 요청도 LOT를 보냈으며 품목·창고·수량·LOT 배정(다중집합)이 같고,
     * 납품일자가 바뀌지 않았거나 재고 처리 전환 행(처리일 기준 수불)이면 보존한다(오너 결정 1).
     */
    private boolean isKept(SalesDeliveryDetailVO old, StockTarget detail, StockLine line, boolean dateChanged) {
        if (old == null || !STOCK_APPLIED.equals(old.getStockStatus()) || line.lots.isEmpty()) {
            return false;
        }
        if (!same(old.getMaterialId(), detail.materialId) || !same(old.getWarehouseId(), line.warehouseId)
                || old.getDeliveryQty() == null || old.getDeliveryQty().compareTo(detail.deliveryQty) != 0) {
            return false;
        }
        if (dateChanged && old.getStockProcessedAt() == null) {
            return false;
        }
        Map<String, Integer> counts = new HashMap<String, Integer>();
        if (old.getLots() != null) {
            for (SalesDeliveryLotVO lot : old.getLots()) {
                countLot(counts, lotKey(lot.getLotId(), lot.getLocationCode(), lot.getDeliveryQty()), 1);
            }
        }
        for (SalesDeliveryLotRequestVO lot : line.lots) {
            countLot(counts, lotKey(lot.getLotId(), lot.getLocationCode(), lot.getQty()), -1);
        }
        for (Integer count : counts.values()) {
            if (count.intValue() != 0) {
                return false;
            }
        }
        return true;
    }

    private String lotKey(Long lotId, String locationCode, BigDecimal qty) {
        return lotId + "|" + (locationCode == null ? "" : locationCode.trim()) + "|"
                + (qty == null ? "" : qty.stripTrailingZeros().toPlainString());
    }

    private void countLot(Map<String, Integer> counts, String key, int delta) {
        Integer current = counts.get(key);
        counts.put(key, Integer.valueOf((current == null ? 0 : current.intValue()) + delta));
    }

    /** 반대분개·LOT 삭제·새 출고 중 하나라도 있으면 true(없으면 잠금·가용 판정을 생략한다). */
    private boolean hasStockWork(List<SalesDeliveryDetailVO> matched, List<SalesDeliveryDetailVO> removed,
            List<StockLine> stock) {
        for (SalesDeliveryDetailVO old : removed) {
            if (STOCK_APPLIED.equals(old.getStockStatus())) {
                return true;
            }
        }
        for (int index = 0; index < stock.size(); index++) {
            StockLine line = stock.get(index);
            if (line.kept) {
                continue;
            }
            SalesDeliveryDetailVO old = matched.get(index);
            if (!line.lots.isEmpty() || (old != null && STOCK_APPLIED.equals(old.getStockStatus()))) {
                return true;
            }
        }
        return false;
    }

    /** 보존 행의 LOT를 품목·창고별 누적 사용량으로 모은다(decideStock 사전 적재). */
    private Map<String, List<SalesDeliveryLotRequestVO>> keptUsage(List<StockTarget> details,
            List<StockLine> stock) {
        Map<String, List<SalesDeliveryLotRequestVO>> used = noUsage();
        for (int index = 0; index < details.size(); index++) {
            StockLine line = stock.get(index);
            if (!line.kept) {
                continue;
            }
            String key = details.get(index).materialId + "|" + line.warehouseId;
            List<SalesDeliveryLotRequestVO> lots = used.get(key);
            if (lots == null) {
                lots = new ArrayList<SalesDeliveryLotRequestVO>();
                used.put(key, lots);
            }
            lots.addAll(line.lots);
        }
        return used;
    }

    private Map<String, List<SalesDeliveryLotRequestVO>> noUsage() {
        return new HashMap<String, List<SalesDeliveryLotRequestVO>>();
    }

    /** 재고에서 빠져나갈(반대분개 대상) 기존 상세: 삭제 행 + 보존이 아닌 맞춤 행. 반영 여부는 reverseAppliedLots가 거른다. */
    private List<SalesDeliveryDetailVO> rowsLeavingStock(List<SalesDeliveryDetailVO> matched,
            List<SalesDeliveryDetailVO> removed, List<StockLine> stock) {
        List<SalesDeliveryDetailVO> rows = new ArrayList<SalesDeliveryDetailVO>(removed);
        for (int index = 0; index < matched.size(); index++) {
            if (matched.get(index) != null && !stock.get(index).kept) {
                rows.add(matched.get(index));
            }
        }
        return rows;
    }

    // ---- 재고 연계 (사양서 20261209_004 3.3·3.4절)

    /** LOT 배정 행을 lot_seq 1..n으로 저장하고 행마다 출고 수불을 기록한다(반영 완료 상세만 호출). */
    void recordLots(DeliveryRef ref, Long detailId, Long materialId, StockLine line) throws Exception {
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

    /**
     * 입력 검증 단계: 상세별 창고·LOT 배정을 정규화한다. 잠금 전이므로 재고는 보지 않는다.
     * 수정 시 보존(KEEP) 행은 형식 검증만 하고 창고 사용 여부 검사를 건너뛴다(재고 이동이 없다).
     * @param matched 수정 시 요청 순서별 맞춘 기존 상세(등록·재고 처리는 null)
     */
    List<StockLine> validateStockLines(Long tenantId, SalesDeliveryRequestVO payload,
            List<StockTarget> details, DecimalPolicy decimalPolicy, List<SalesDeliveryDetailVO> matched,
            boolean dateChanged) throws Exception {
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
            StockLine line = new StockLine(validWarehouse(request.getWarehouseId()), lots);
            if (matched != null && isKept(matched.get(index), details.get(index), line, dateChanged)) {
                line.kept = true;
                line.status = STOCK_APPLIED;
            } else {
                requireUsableWarehouse(tenantId, request.getWarehouseId(), label);
            }
            lines.add(line);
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

    private List<StockUnitKeyVO> plannedKeys(List<StockTarget> details, List<StockLine> stock) {
        List<StockUnitKeyVO> keys = new ArrayList<StockUnitKeyVO>();
        for (int index = 0; index < details.size(); index++) {
            StockLine line = stock.get(index);
            if (line.kept) {
                continue;
            }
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
     * @param seedUsed 품목·창고별로 미리 쓰인 LOT(수정 시 보존 행). 보존 행 자체는 다시 판정하지 않는다.
     */
    private void decideStock(Long tenantId, List<StockTarget> details, List<StockLine> stock,
            Long excludeDeliveryId, Map<String, List<SalesDeliveryLotRequestVO>> seedUsed) throws Exception {
        Map<String, List<SalesDeliveryLotRequestVO>> used =
                new HashMap<String, List<SalesDeliveryLotRequestVO>>(seedUsed);
        for (int index = 0; index < details.size(); index++) {
            StockLine line = stock.get(index);
            if (line.kept) {
                continue;
            }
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
    boolean isLegacyStock(List<SalesDeliveryDetailVO> details) {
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
    void attachLots(List<SalesDeliveryDetailVO> details, List<SalesDeliveryLotVO> lots) {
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

    // ---- 공통 도우미 (서비스와 같은 문구·상태)

    private void validateText(String value, int maxLength, String label) {
        if (value != null && value.trim().length() > maxLength) {
            throw badRequest(label + "은 " + maxLength + "자 이내로 입력해 주세요.");
        }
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

    private Map<String, Object> referenceParams(Long tenantId, Long id) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("id", id);
        return params;
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    // ---- 값 객체 (패키지 전용)

    /** 재고 판정에 필요한 상세 값. 재고 처리 대상이면 저장된 상세 ID, 저장 전 상세는 null. */
    static final class StockTarget {
        final Long savedDetailId;
        final Long materialId;
        final BigDecimal deliveryQty;

        StockTarget(Long savedDetailId, Long materialId, BigDecimal deliveryQty) {
            this.savedDetailId = savedDetailId;
            this.materialId = materialId;
            this.deliveryQty = deliveryQty;
        }
    }

    /** 상세 1행의 재고 판정: 창고, 정규화된 LOT 배정, 판정 상태(APPLIED/PENDING), 보존 여부. */
    static final class StockLine {
        final Long warehouseId;
        List<SalesDeliveryLotRequestVO> lots;
        String status;
        /** 수정 시 기존 반영을 그대로 두는 행(반대분개·LOT 재기록·재고 컬럼 갱신 없음). */
        boolean kept;

        StockLine(Long warehouseId, List<SalesDeliveryLotRequestVO> lots) {
            this.warehouseId = warehouseId;
            this.lots = lots;
        }
    }

    /** 수불 기록에 필요한 납품 문서 정보. postingDt는 저장 시 납품일, 재고 처리 시 처리일(오늘). */
    static final class DeliveryRef {
        final Long tenantId;
        final String userId;
        final Long deliveryId;
        final String deliveryNo;
        final LocalDate postingDt;

        DeliveryRef(Long tenantId, String userId, Long deliveryId, String deliveryNo, LocalDate postingDt) {
            this.tenantId = tenantId;
            this.userId = userId;
            this.deliveryId = deliveryId;
            this.deliveryNo = deliveryNo;
            this.postingDt = postingDt;
        }
    }
}
