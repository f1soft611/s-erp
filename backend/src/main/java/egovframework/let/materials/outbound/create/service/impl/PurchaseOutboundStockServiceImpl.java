package egovframework.let.materials.outbound.create.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundLotSuggestionRowVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundLotSuggestionVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundRequestRowVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundStockLotVO;
import egovframework.let.materials.outbound.create.domain.repository.PurchaseOutboundDAO;
import egovframework.let.materials.outbound.create.domain.repository.PurchaseOutboundStockDAO;
import egovframework.let.materials.outbound.create.service.PurchaseOutboundStockService;

/**
 * 출고 LOT 도움창·FEFO 분할 제안 조회 서비스 구현 클래스. 조회 전용이며 재고를 바꾸지 않는다.
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Service("purchaseOutboundStockService")
public class PurchaseOutboundStockServiceImpl extends EgovAbstractServiceImpl implements PurchaseOutboundStockService {

    /**
     * FEFO: 소비기한(1순위) → 제조일(2순위) → 입고일(3순위) 오름차순(없는 값은 뒤), LOT ID, Location 코드. SQL ORDER BY와 같은 규칙이다.
     * 소비기한이 없는 LOT는 소비기한이 있는 LOT 뒤에서 제조일, 제조일도 없으면 입고일 순이다.
     */
    static final Comparator<PurchaseOutboundStockLotVO> FEFO_ORDER = new Comparator<PurchaseOutboundStockLotVO>() {
        @Override
        public int compare(PurchaseOutboundStockLotVO a, PurchaseOutboundStockLotVO b) {
            int result = compareDates(a.getExpireDt(), b.getExpireDt(), true);
            if (result == 0) {
                result = compareDates(a.getManufactureDt(), b.getManufactureDt(), true);
            }
            if (result == 0) {
                result = compareDates(a.getReceiptDt(), b.getReceiptDt(), true);
            }
            if (result == 0) {
                result = compareLongs(a.getLotId(), b.getLotId());
            }
            if (result == 0) {
                result = nullToEmpty(a.getLocationCode()).compareTo(nullToEmpty(b.getLocationCode()));
            }
            return result;
        }
    };

    private final PurchaseOutboundStockDAO stockDAO;
    private final PurchaseOutboundDAO outboundDAO;

    public PurchaseOutboundStockServiceImpl(PurchaseOutboundStockDAO stockDAO, PurchaseOutboundDAO outboundDAO) {
        this.stockDAO = stockDAO;
        this.outboundDAO = outboundDAO;
    }

    @Override
    public List<PurchaseOutboundStockLotVO> listStockLots(Long tenantId, Long materialId, Long warehouseId,
            String locationCode, Long excludeOutboundId) throws Exception {
        requireTenant(tenantId);
        if (materialId == null || materialId < 1L) {
            throw badRequest("품목을 지정해 주세요.");
        }
        if (warehouseId == null || warehouseId < 1L) {
            throw badRequest("창고를 지정해 주세요.");
        }
        return loadLots(tenantId, materialId, warehouseId, locationCode, excludeOutboundId);
    }

    @Override
    public PurchaseOutboundLotSuggestionVO suggestLots(Long tenantId, Long requestDetailId, Long warehouseId,
            BigDecimal qty, Long excludeOutboundId) throws Exception {
        requireTenant(tenantId);
        if (requestDetailId == null || requestDetailId < 1L) {
            throw badRequest("출고할 의뢰 품목을 지정해 주세요.");
        }
        if (warehouseId == null || warehouseId < 1L) {
            throw badRequest("창고를 지정해 주세요.");
        }
        if (qty != null && qty.signum() <= 0) {
            throw badRequest("수량은 0보다 커야 합니다.");
        }
        Map<String, Object> warehouseParams = new HashMap<String, Object>();
        warehouseParams.put("tenantId", tenantId);
        warehouseParams.put("id", warehouseId);
        if (!outboundDAO.existsWarehouse(warehouseParams)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "사용할 수 없는 창고입니다.");
        }
        Map<String, Object> requestParams = new HashMap<String, Object>();
        requestParams.put("tenantId", tenantId);
        requestParams.put("ids", Collections.singletonList(requestDetailId));
        requestParams.put("excludeOutboundId", excludeOutboundId);
        List<PurchaseOutboundRequestRowVO> requestRows = outboundDAO.selectRequestRows(requestParams);
        if (requestRows == null || requestRows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "출고할 의뢰 품목을 찾을 수 없거나 취소된 의뢰입니다.");
        }
        PurchaseOutboundRequestRowVO request = requestRows.get(0);
        if ("Y".equals(request.getCloseAt())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "마감된 의뢰 품목은 출고할 수 없습니다.");
        }
        BigDecimal target = qty;
        if (target == null) {
            BigDecimal other = request.getOtherOutboundQty() == null ? BigDecimal.ZERO : request.getOtherOutboundQty();
            target = request.getRequestQty().subtract(other);
        }
        if (target.signum() < 0) {
            target = BigDecimal.ZERO;
        }
        List<PurchaseOutboundStockLotVO> lots = loadLots(tenantId, request.getMaterialId(), warehouseId, null,
                excludeOutboundId);
        PurchaseOutboundLotSuggestionVO suggestion = fill(lots, target);
        suggestion.setPurchaseOutboundRequestDetailId(requestDetailId);
        suggestion.setMaterialId(request.getMaterialId());
        suggestion.setWarehouseId(warehouseId);
        return suggestion;
    }

    /** FEFO 순으로 정렬된 LOT 행에서 필요 수량을 채운다. 재고가 모자라면 가능한 만큼만 채우고 부족분을 기록한다. */
    static PurchaseOutboundLotSuggestionVO fill(List<PurchaseOutboundStockLotVO> sortedLots, BigDecimal target) {
        PurchaseOutboundLotSuggestionVO suggestion = new PurchaseOutboundLotSuggestionVO();
        suggestion.setRequestedQty(target);
        BigDecimal remaining = target;
        List<PurchaseOutboundLotSuggestionRowVO> rows = new ArrayList<PurchaseOutboundLotSuggestionRowVO>();
        for (PurchaseOutboundStockLotVO lot : sortedLots) {
            if (remaining.signum() <= 0) {
                break;
            }
            if (lot.getStockQty() == null || lot.getStockQty().signum() <= 0) {
                continue;
            }
            BigDecimal take = lot.getStockQty().min(remaining);
            PurchaseOutboundLotSuggestionRowVO row = new PurchaseOutboundLotSuggestionRowVO();
            row.setLotId(lot.getLotId());
            row.setLotNo(lot.getLotNo());
            row.setLocationCode(nullToEmpty(lot.getLocationCode()));
            row.setOutboundQty(take);
            row.setStockQty(lot.getStockQty());
            row.setManufactureDt(lot.getManufactureDt());
            row.setExpireDt(lot.getExpireDt());
            rows.add(row);
            remaining = remaining.subtract(take);
        }
        suggestion.setRows(rows);
        suggestion.setSuggestedQty(target.subtract(remaining));
        suggestion.setShortageQty(remaining);
        return suggestion;
    }

    private List<PurchaseOutboundStockLotVO> loadLots(Long tenantId, Long materialId, Long warehouseId,
            String locationCode, Long excludeOutboundId) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("materialId", materialId);
        params.put("warehouseId", warehouseId);
        params.put("locationCode", locationCode == null ? null : locationCode.trim());
        params.put("excludeOutboundId", excludeOutboundId);
        List<PurchaseOutboundStockLotVO> rows = stockDAO.selectStockLots(params);
        List<PurchaseOutboundStockLotVO> sorted = new ArrayList<PurchaseOutboundStockLotVO>(
                rows == null ? Collections.<PurchaseOutboundStockLotVO>emptyList() : rows);
        Collections.sort(sorted, FEFO_ORDER);
        return sorted;
    }

    private static int compareDates(LocalDate a, LocalDate b, boolean nullsLast) {
        if (a == null && b == null) {
            return 0;
        }
        if (a == null) {
            return nullsLast ? 1 : -1;
        }
        if (b == null) {
            return nullsLast ? -1 : 1;
        }
        return a.compareTo(b);
    }

    private static int compareLongs(Long a, Long b) {
        if (a == null && b == null) {
            return 0;
        }
        if (a == null) {
            return 1;
        }
        if (b == null) {
            return -1;
        }
        return a.compareTo(b);
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }

    private static void requireTenant(Long tenantId) {
        if (tenantId == null || tenantId < 1L) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
