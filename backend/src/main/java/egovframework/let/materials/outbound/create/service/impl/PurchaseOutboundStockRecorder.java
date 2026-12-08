package egovframework.let.materials.outbound.create.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Component;

import egovframework.let.stock.ledger.domain.model.StockLedgerVO;
import egovframework.let.stock.ledger.domain.model.StockPostRequestVO;
import egovframework.let.stock.ledger.domain.model.StockUnitKeyVO;
import egovframework.let.stock.ledger.service.StockLedgerService;

/**
 * 출고(MO)와 재고(수불 이력·현재고)를 잇는 부품. 출고 서비스의 트랜잭션 안에서 호출된다.
 * 사양서 docs/spec/20261205/20261205_002_출고재고연결_상세사양서.md 3절
 * <ul>
 * <li>등록: 수불 이력(PURCHASE_OUTBOUND, -) → 현재고 감소(부족하면 409)</li>
 * <li>수정: 기존 유효 이력을 먼저 반대분개(재고 복원)한 뒤 새 값을 기록 — 입고와 순서가 반대</li>
 * <li>취소·행 제거: 유효 이력을 반대분개</li>
 * </ul>
 * 유효 이력이 없는 행(재고 연결 이전)은 재고를 건드리지 않는다.
 * 클래스 이름이 *Impl이 아니어서 전역 트랜잭션 Advisor 대상이 아니며, 호출한 출고 트랜잭션에 그대로 참여한다.
 */
@Component("purchaseOutboundStockRecorder")
public class PurchaseOutboundStockRecorder {

    static final String SOURCE_TYPE = "PURCHASE_OUTBOUND";
    static final String IO_TYPE = "PURCHASE_OUTBOUND";

    private final StockLedgerService stockLedgerService;

    public PurchaseOutboundStockRecorder(StockLedgerService stockLedgerService) {
        this.stockLedgerService = stockLedgerService;
    }

    /**
     * 교착 방지: 이 출고 문서가 건드릴 현재고 행을 고정 순서로 먼저 잠근다. 재고를 바꾸기 전에 호출한다.
     * @param outboundId 기존 문서 ID(신규 등록은 null)
     * @param planned 새로 반영할 키(LOT 있는 행만)
     */
    public void lockStock(Long tenantId, Long outboundId, List<StockUnitKeyVO> planned) throws Exception {
        stockLedgerService.lockOnhand(tenantId, SOURCE_TYPE, outboundId, planned);
    }

    /** 출고 행을 재고에서 뺀다. 재고가 부족하면 409(ResponseStatusException)가 전파된다. */
    public void recordOutbound(Long tenantId, String userId, Long outboundId, String outboundNo, LocalDate outboundDt,
            Long detailId, Long materialId, Long warehouseId, String locationCode, Long lotId, BigDecimal qty)
            throws Exception {
        StockPostRequestVO request = new StockPostRequestVO();
        request.setTenantId(tenantId);
        request.setPostingDt(outboundDt);
        request.setIoType(IO_TYPE);
        request.setQty(qty);
        request.setWarehouseId(warehouseId);
        request.setLocationCode(locationCode == null ? "" : locationCode);
        request.setMaterialId(materialId);
        request.setLotId(lotId);
        request.setSourceType(SOURCE_TYPE);
        request.setSourceId(outboundId);
        request.setSourceDetailId(detailId);
        request.setSourceNo(outboundNo);
        request.setActorId(userId);
        stockLedgerService.post(request);
    }

    /**
     * 행의 유효 이력을 모두 반대분개해 재고를 복원한다(수정 전 복원·행 제거·취소).
     * 수정은 이 메서드로 복원한 뒤 {@link #recordOutbound}로 새 값을 기록한다.
     * @return 반대분개한 이력 건수(재고 연결 이전 행은 0)
     */
    public int reverseDetail(Long tenantId, String userId, Long detailId) throws Exception {
        List<StockLedgerVO> active = stockLedgerService.listActiveBySource(tenantId, SOURCE_TYPE, detailId);
        for (StockLedgerVO row : active) {
            stockLedgerService.reverse(tenantId, row.getStockLedgerId(), userId);
        }
        return active.size();
    }
}
