package egovframework.let.stock.ledger.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.stock.ledger.domain.model.StockLedgerVO;
import egovframework.let.stock.ledger.domain.model.StockPostRequestVO;
import egovframework.let.stock.ledger.domain.model.StockUnitKeyVO;
import egovframework.let.stock.ledger.domain.repository.StockLedgerDAO;
import egovframework.let.stock.ledger.service.StockLedgerService;

/**
 * 재고 반영 공통 서비스 구현.
 * <p>
 * 현재고 감소는 "stock_qty &gt;= 수량" 조건부 UPDATE 한 문장으로 검사와 차감을 함께 하므로, 잠기는 것은 해당
 * 재고 단위(창고+Location+품목+LOT) 한 행뿐이다. 부족하면 409로 거부하고 호출한 업무 트랜잭션 전체가 롤백된다.
 * </p>
 * @author S-ERP
 * @since 2026.12.04
 * @version 1.0
 */
@Service("stockLedgerService")
public class StockLedgerServiceImpl extends EgovAbstractServiceImpl implements StockLedgerService {

    /** 재고가 늘어나는 입출 유형. 나머지 유형은 줄어든다(DB ck_stock_ledger_sign_rule 과 같다). */
    static final Set<String> INCREASE_TYPES = Collections.unmodifiableSet(new HashSet<String>(
            Arrays.asList("OPENING", "PURCHASE_RECEIPT", "TRANSFER_IN", "ADJUST_IN")));
    static final Set<String> DECREASE_TYPES = Collections.unmodifiableSet(new HashSet<String>(
            Arrays.asList("PURCHASE_OUTBOUND", "TRANSFER_OUT", "ADJUST_OUT", "RETURN_OUT", "SALES_DELIVERY")));
    private static final int MAX_ACTOR_LENGTH = 100;
    private static final int MAX_LOCATION_LENGTH = 50;

    private final StockLedgerDAO stockLedgerDAO;

    public StockLedgerServiceImpl(StockLedgerDAO stockLedgerDAO) {
        this.stockLedgerDAO = stockLedgerDAO;
    }

    @Override
    public StockLedgerVO post(StockPostRequestVO request) throws Exception {
        StockLedgerVO ledger = validate(request);
        requireNotClosed(ledger.getTenantId(), ledger.getPostingDt());
        apply(ledger);
        ledger.setStockLedgerId(stockLedgerDAO.insertLedger(ledger));
        return ledger;
    }

    @Override
    public List<StockLedgerVO> listActiveBySource(Long tenantId, String sourceType, Long sourceDetailId) throws Exception {
        if (tenantId == null || sourceType == null || sourceDetailId == null) {
            return Collections.emptyList();
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("sourceType", sourceType);
        params.put("sourceDetailId", sourceDetailId);
        List<StockLedgerVO> rows = stockLedgerDAO.selectActiveBySource(params);
        return rows == null ? Collections.<StockLedgerVO>emptyList() : rows;
    }

    @Override
    public StockLedgerVO reverse(Long tenantId, Long stockLedgerId, String actorId) throws Exception {
        String actor = requireActor(actorId);
        if (tenantId == null || stockLedgerId == null) {
            throw badRequest("반대분개할 수불 이력이 필요합니다.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("stockLedgerId", stockLedgerId);
        StockLedgerVO original = stockLedgerDAO.selectLedgerForUpdate(params);
        if (original == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "수불 이력을 찾을 수 없습니다.");
        }
        if (original.getReverseLedgerId() != null) {
            throw conflict("반대분개 이력은 다시 반대분개할 수 없습니다.");
        }
        if (stockLedgerDAO.existsReversal(params)) {
            throw conflict("이미 반대분개된 수불 이력입니다.");
        }
        // 수정·취소는 원 수불일자로 반대분개하므로, 마감된 기간의 문서는 여기서 막힌다.
        requireNotClosed(original.getTenantId(), original.getPostingDt());
        StockLedgerVO reversal = new StockLedgerVO();
        reversal.setTenantId(original.getTenantId());
        reversal.setPostingDt(original.getPostingDt());
        reversal.setIoType(original.getIoType());
        reversal.setIoSign(-original.getIoSign());
        reversal.setIoQty(original.getIoQty());
        reversal.setWarehouseId(original.getWarehouseId());
        reversal.setLocationCode(original.getLocationCode() == null ? "" : original.getLocationCode());
        reversal.setMaterialId(original.getMaterialId());
        reversal.setLotId(original.getLotId());
        reversal.setSourceType(original.getSourceType());
        reversal.setSourceId(original.getSourceId());
        reversal.setSourceDetailId(original.getSourceDetailId());
        reversal.setSourceNo(original.getSourceNo());
        reversal.setReverseLedgerId(original.getStockLedgerId());
        reversal.setCreatedBy(actor);
        apply(reversal);
        try {
            reversal.setStockLedgerId(stockLedgerDAO.insertLedger(reversal));
        } catch (DuplicateKeyException ex) {
            throw conflict("이미 반대분개된 수불 이력입니다.");
        }
        return reversal;
    }

    @Override
    public void lockOnhand(Long tenantId, String sourceType, Long sourceId, List<StockUnitKeyVO> plannedKeys)
            throws Exception {
        if (tenantId == null) {
            return;
        }
        Set<StockUnitKeyVO> keys = new TreeSet<StockUnitKeyVO>();
        if (sourceType != null && sourceId != null) {
            keys.addAll(selectSourceKeys(tenantId, sourceType, sourceId, null));
        }
        if (plannedKeys != null) {
            for (StockUnitKeyVO planned : plannedKeys) {
                if (planned == null) {
                    continue;
                }
                if (planned.getLotId() != null && planned.getMaterialId() != null) {
                    keys.add(new StockUnitKeyVO(planned.getWarehouseId(), planned.getLocationCode(),
                            planned.getMaterialId(), planned.getLotId()));
                } else if (planned.getSourceDetailId() != null && sourceType != null) {
                    for (StockUnitKeyVO old : selectSourceKeys(tenantId, sourceType, null, planned.getSourceDetailId())) {
                        keys.add(new StockUnitKeyVO(planned.getWarehouseId(), planned.getLocationCode(),
                                old.getMaterialId(), old.getLotId()));
                    }
                }
            }
        }
        for (StockUnitKeyVO key : keys) {
            if (key.getWarehouseId() == null || key.getMaterialId() == null || key.getLotId() == null) {
                continue;
            }
            Map<String, Object> params = new HashMap<String, Object>();
            params.put("tenantId", tenantId);
            params.put("warehouseId", key.getWarehouseId());
            params.put("locationCode", key.getLocationCode());
            params.put("materialId", key.getMaterialId());
            params.put("lotId", key.getLotId());
            stockLedgerDAO.lockOnhandRow(params); // TreeSet 순서 = 전역 고정 잠금 순서
        }
    }

    private List<StockUnitKeyVO> selectSourceKeys(Long tenantId, String sourceType, Long sourceId, Long sourceDetailId)
            throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("sourceType", sourceType);
        params.put("sourceId", sourceId);
        params.put("sourceDetailId", sourceDetailId);
        List<StockUnitKeyVO> rows = stockLedgerDAO.selectOnhandKeysBySource(params);
        return rows == null ? new ArrayList<StockUnitKeyVO>() : rows;
    }

    /** 부호에 따라 현재고를 증감한다. 감소는 재고가 부족하면 409. */
    private void apply(StockLedgerVO ledger) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", ledger.getTenantId());
        params.put("warehouseId", ledger.getWarehouseId());
        params.put("locationCode", ledger.getLocationCode());
        params.put("materialId", ledger.getMaterialId());
        params.put("lotId", ledger.getLotId());
        params.put("qty", ledger.getIoQty());
        params.put("actorId", ledger.getCreatedBy());
        if (ledger.getIoSign() > 0) {
            stockLedgerDAO.addOnhand(params);
            return;
        }
        if (stockLedgerDAO.subtractOnhand(params) != 1) {
            throw conflict("재고가 부족하여 처리할 수 없습니다. 이미 출고·사용된 재고가 있는지 확인해 주세요.");
        }
    }

    /** 재고마감일(포함) 이전 일자의 입출고는 거부한다(400). 마감이 없으면 통과. */
    private void requireNotClosed(Long tenantId, LocalDate postingDt) throws Exception {
        LocalDate closedUntil = stockLedgerDAO.selectClosedUntil(tenantId);
        if (closedUntil != null && postingDt != null && !postingDt.isAfter(closedUntil)) {
            throw badRequest("재고마감(" + closedUntil + ") 이전 일자는 입출고를 처리할 수 없습니다. 수불일자: " + postingDt);
        }
    }

    private StockLedgerVO validate(StockPostRequestVO request) {
        if (request == null) {
            throw badRequest("수불 요청이 필요합니다.");
        }
        if (request.getTenantId() == null || request.getPostingDt() == null) {
            throw badRequest("테넌트와 수불일자가 필요합니다.");
        }
        String type = request.getIoType() == null ? "" : request.getIoType().trim();
        int sign;
        if (INCREASE_TYPES.contains(type)) {
            sign = 1;
        } else if (DECREASE_TYPES.contains(type)) {
            sign = -1;
        } else {
            throw badRequest("지원하지 않는 입출 유형입니다: " + type);
        }
        BigDecimal qty = request.getQty();
        if (qty == null || qty.signum() <= 0) {
            throw badRequest("수불 수량은 0보다 커야 합니다.");
        }
        if (request.getWarehouseId() == null || request.getMaterialId() == null || request.getLotId() == null) {
            throw badRequest("창고·품목·LOT가 필요합니다.");
        }
        String location = request.getLocationCode() == null ? "" : request.getLocationCode().trim();
        if (location.length() > MAX_LOCATION_LENGTH) {
            throw badRequest("Location 코드는 50자 이하여야 합니다.");
        }
        StockLedgerVO ledger = new StockLedgerVO();
        ledger.setTenantId(request.getTenantId());
        ledger.setPostingDt(request.getPostingDt());
        ledger.setIoType(type);
        ledger.setIoSign(sign);
        ledger.setIoQty(qty);
        ledger.setWarehouseId(request.getWarehouseId());
        ledger.setLocationCode(location);
        ledger.setMaterialId(request.getMaterialId());
        ledger.setLotId(request.getLotId());
        ledger.setSourceType(request.getSourceType());
        ledger.setSourceId(request.getSourceId());
        ledger.setSourceDetailId(request.getSourceDetailId());
        ledger.setSourceNo(request.getSourceNo());
        ledger.setRemark(request.getRemark());
        ledger.setCreatedBy(requireActor(request.getActorId()));
        return ledger;
    }

    private static String requireActor(String actorId) {
        String actor = actorId == null ? "" : actorId.trim();
        if (actor.isEmpty() || actor.length() > MAX_ACTOR_LENGTH) {
            throw badRequest("등록자 ID는 1~100자여야 합니다.");
        }
        return actor;
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }
}
