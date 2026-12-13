package egovframework.let.stock.lot.service.impl;

import java.math.BigDecimal;
import java.math.RoundingMode;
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

import egovframework.let.stock.lot.domain.model.StockAllocationVO;
import egovframework.let.stock.lot.domain.model.StockLotSuggestionVO;
import egovframework.let.stock.lot.domain.model.StockLotVO;
import egovframework.let.stock.lot.domain.repository.StockLotDAO;
import egovframework.let.stock.lot.service.StockLotService;

/**
 * 범용 재고 LOT 조회·FEFO 분할 제안 서비스 구현 클래스. 조회 전용이며 재고를 바꾸지 않는다.
 *
 * @author S-ERP
 * @since 2026.12.09
 * @version 1.0
 */
@Service("stockLotService")
public class StockLotServiceImpl extends EgovAbstractServiceImpl implements StockLotService {

    /** FEFO: 소비기한(없는 값은 뒤) → 입고일(없는 값은 뒤) → LOT ID → Location 코드. */
    static final Comparator<StockLotVO> FEFO_ORDER = new Comparator<StockLotVO>() {
        @Override
        public int compare(StockLotVO a, StockLotVO b) {
            int result = compareDates(a.getExpireDt(), b.getExpireDt());
            if (result == 0) {
                result = compareDates(a.getReceiptDt(), b.getReceiptDt());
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

    /** 제안 수량 소수 자릿수(qtyScale) 상한. 사양서 20261210_001 3.1절. */
    static final int MAX_QTY_SCALE = 6;

    private final StockLotDAO stockLotDAO;

    public StockLotServiceImpl(StockLotDAO stockLotDAO) {
        this.stockLotDAO = stockLotDAO;
    }

    @Override
    public List<StockLotVO> listStockLots(Long tenantId, Long materialId, Long warehouseId, String locationCode,
            String excludeSourceType, Long excludeSourceId) throws Exception {
        requireTenant(tenantId);
        requireKeys(materialId, warehouseId);
        return loadLots(tenantId, materialId, warehouseId, locationCode, excludeSourceType, excludeSourceId);
    }

    @Override
    public StockLotSuggestionVO suggestLots(Long tenantId, Long materialId, Long warehouseId, BigDecimal qty,
            String excludeSourceType, Long excludeSourceId) throws Exception {
        return suggestLots(tenantId, materialId, warehouseId, qty, excludeSourceType, excludeSourceId, null);
    }

    @Override
    public StockLotSuggestionVO suggestLots(Long tenantId, Long materialId, Long warehouseId, BigDecimal qty,
            String excludeSourceType, Long excludeSourceId, Integer qtyScale) throws Exception {
        requireTenant(tenantId);
        requireKeys(materialId, warehouseId);
        if (qty == null || qty.signum() <= 0) {
            throw badRequest("수량은 0보다 커야 합니다.");
        }
        if (qtyScale != null) {
            if (qtyScale < 0 || qtyScale > MAX_QTY_SCALE) {
                throw badRequest("수량 소수 자릿수는 0~6이어야 합니다.");
            }
            if (qty.stripTrailingZeros().scale() > qtyScale) {
                throw badRequest("수량의 소수 자릿수가 허용 범위를 넘습니다.");
            }
        }
        List<StockLotVO> lots = loadLots(tenantId, materialId, warehouseId, null, excludeSourceType, excludeSourceId);
        BigDecimal remaining = qty;
        List<StockAllocationVO> allocations = new ArrayList<StockAllocationVO>();
        for (StockLotVO lot : lots) {
            if (remaining.signum() <= 0) {
                break;
            }
            BigDecimal available = qtyScale == null ? lot.getAvailableQty()
                    : lot.getAvailableQty().setScale(qtyScale, RoundingMode.DOWN);
            BigDecimal take = available.min(remaining);
            if (take.signum() <= 0) {
                continue;
            }
            StockAllocationVO row = new StockAllocationVO();
            row.setLocationCode(nullToEmpty(lot.getLocationCode()));
            row.setLotId(lot.getLotId());
            row.setQty(take);
            allocations.add(row);
            remaining = remaining.subtract(take);
        }
        StockLotSuggestionVO suggestion = new StockLotSuggestionVO();
        suggestion.setAllocations(allocations);
        suggestion.setShortageQty(remaining);
        return suggestion;
    }

    private List<StockLotVO> loadLots(Long tenantId, Long materialId, Long warehouseId, String locationCode,
            String excludeSourceType, Long excludeSourceId) throws Exception {
        boolean hasSourceType = excludeSourceType != null && !excludeSourceType.trim().isEmpty();
        if (hasSourceType != (excludeSourceId != null)) {
            throw badRequest("제외할 원천 유형과 원천 ID는 함께 지정해야 합니다.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("materialId", materialId);
        params.put("warehouseId", warehouseId);
        params.put("locationCode", locationCode == null ? null : locationCode.trim());
        List<StockLotVO> rows = stockLotDAO.selectStockLots(params);
        List<StockLotVO> lots = new ArrayList<StockLotVO>(
                rows == null ? Collections.<StockLotVO>emptyList() : rows);

        if (hasSourceType) {
            params.put("excludeSourceType", excludeSourceType.trim());
            params.put("excludeSourceId", excludeSourceId);
            List<StockLotVO> taken = stockLotDAO.selectSourceOutboundQty(params);
            Map<String, BigDecimal> addBack = new HashMap<String, BigDecimal>();
            if (taken != null) {
                for (StockLotVO t : taken) {
                    String key = key(t);
                    BigDecimal prev = addBack.get(key);
                    BigDecimal qty = t.getAvailableQty() == null ? BigDecimal.ZERO : t.getAvailableQty();
                    addBack.put(key, prev == null ? qty : prev.add(qty));
                }
            }
            for (StockLotVO lot : lots) {
                BigDecimal extra = addBack.get(key(lot));
                if (extra != null) {
                    lot.setAvailableQty(nullToZero(lot.getAvailableQty()).add(extra));
                }
            }
        }

        List<StockLotVO> result = new ArrayList<StockLotVO>();
        for (StockLotVO lot : lots) {
            if (lot.getAvailableQty() != null && lot.getAvailableQty().signum() > 0) {
                result.add(lot);
            }
        }
        Collections.sort(result, FEFO_ORDER);
        return result;
    }

    private static String key(StockLotVO lot) {
        return lot.getLotId() + "|" + nullToEmpty(lot.getLocationCode());
    }

    private static BigDecimal nullToZero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private static int compareDates(LocalDate a, LocalDate b) {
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

    private static void requireKeys(Long materialId, Long warehouseId) {
        if (materialId == null || materialId < 1L) {
            throw badRequest("품목을 지정해 주세요.");
        }
        if (warehouseId == null || warehouseId < 1L) {
            throw badRequest("창고를 지정해 주세요.");
        }
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
