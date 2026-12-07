package egovframework.let.materials.receipt.create.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Component;

import egovframework.let.materials.lot.domain.model.MaterialLotVO;
import egovframework.let.materials.lot.service.MaterialLotService;
import egovframework.let.stock.ledger.domain.model.StockLedgerVO;
import egovframework.let.stock.ledger.domain.model.StockPostRequestVO;
import egovframework.let.stock.ledger.domain.model.StockUnitKeyVO;
import egovframework.let.stock.ledger.service.StockLedgerService;

/**
 * 입고(MI)와 LOT·재고를 잇는 부품. 입고 서비스의 트랜잭션 안에서 호출된다.
 * 사양서 docs/spec/20261204/20261204_012_입고재고연결_상세사양서.md 2절
 * <ul>
 * <li>등록: LOT 발급 → 수불 이력(PURCHASE_RECEIPT, +) → 현재고 증가</li>
 * <li>수정: 새 값으로 먼저 기록한 뒤 기존 유효 이력을 반대분개(일부 출고된 뒤에도 수량을 줄일 수 있게)</li>
 * <li>취소·행 제거: 유효 이력을 반대분개</li>
 * <li>재고 도입 전 입고(유효 이력 없음)는 재고를 바꾸지 않는다</li>
 * </ul>
 * 클래스 이름이 *Impl이 아니어서 전역 트랜잭션 Advisor 대상이 아니며, 호출한 입고 트랜잭션에 그대로 참여한다.
 */
@Component("purchaseReceiptStockRecorder")
public class PurchaseReceiptStockRecorder {

    static final String SOURCE_TYPE = "PURCHASE_RECEIPT";
    static final String IO_TYPE = "PURCHASE_RECEIPT";

    private final MaterialLotService materialLotService;
    private final StockLedgerService stockLedgerService;

    public PurchaseReceiptStockRecorder(MaterialLotService materialLotService, StockLedgerService stockLedgerService) {
        this.materialLotService = materialLotService;
        this.stockLedgerService = stockLedgerService;
    }

    /**
     * 교착 방지: 이 입고 문서가 이미 건드린 현재고 행과 옮겨 갈 행을 고정 순서로 먼저 잠근다. 수정·취소에서 재고를 바꾸기 전에 호출한다.
     * @param planned 새 창고·Location으로 옮기는 계획(relocation 키)
     */
    public void lockStock(Long tenantId, Long receiptId, List<StockUnitKeyVO> planned) throws Exception {
        stockLedgerService.lockOnhand(tenantId, SOURCE_TYPE, receiptId, planned);
    }

    /** 입고 행에 쓸 LOT를 발급한다(관리품목은 새 LOT, 미관리 품목은 X+품목코드). */
    public MaterialLotVO issueLot(Long tenantId, String userId, Long materialId, LocalDate manufactureDt,
            LocalDate expireDt, LocalDate receiptDt) throws Exception {
        return materialLotService.issueLot(tenantId, materialId, manufactureDt, expireDt, receiptDt, userId);
    }

    /** 수정된 제조일·소비기한을 관리품목 LOT에 반영한다. */
    public void syncLotDates(Long tenantId, String userId, String lotNo, LocalDate manufactureDt,
            LocalDate expireDt) throws Exception {
        materialLotService.syncManagedLotDates(tenantId, lotNo, manufactureDt, expireDt, userId);
    }

    /** 새 입고 행을 재고에 더한다. */
    public void recordReceipt(Long tenantId, String userId, Long receiptId, String receiptNo, LocalDate receiptDt,
            Long receiptDetailId, Long materialId, Long warehouseId, String locationCode, BigDecimal qty, Long lotId)
            throws Exception {
        stockLedgerService.post(request(tenantId, userId, receiptId, receiptNo, receiptDt, receiptDetailId, materialId,
                warehouseId, locationCode, qty, lotId));
    }

    /**
     * 수정된 입고 행을 다시 기록한다. 기존 유효 이력이 없으면(재고 도입 전 입고) 아무것도 하지 않는다.
     * 새 값을 먼저 더한 뒤 기존 이력을 반대분개하므로, 일부가 이미 출고되었어도 남은 재고 범위에서 수량을 줄일 수 있다.
     * @return 다시 기록했으면 true
     */
    public boolean repostDetail(Long tenantId, String userId, Long receiptId, String receiptNo, LocalDate receiptDt,
            Long receiptDetailId, Long materialId, Long warehouseId, String locationCode, BigDecimal qty)
            throws Exception {
        List<StockLedgerVO> active = stockLedgerService.listActiveBySource(tenantId, SOURCE_TYPE, receiptDetailId);
        if (active.isEmpty()) {
            return false;
        }
        Long lotId = active.get(0).getLotId();
        stockLedgerService.post(request(tenantId, userId, receiptId, receiptNo, receiptDt, receiptDetailId, materialId,
                warehouseId, locationCode, qty, lotId));
        for (StockLedgerVO row : active) {
            stockLedgerService.reverse(tenantId, row.getStockLedgerId(), userId);
        }
        return true;
    }

    /**
     * 입고 행의 유효 이력을 모두 반대분개한다(행 제거·입고 취소).
     * @return 반대분개한 이력 건수(재고 도입 전 입고는 0)
     */
    public int reverseDetail(Long tenantId, String userId, Long receiptDetailId) throws Exception {
        List<StockLedgerVO> active = stockLedgerService.listActiveBySource(tenantId, SOURCE_TYPE, receiptDetailId);
        for (StockLedgerVO row : active) {
            stockLedgerService.reverse(tenantId, row.getStockLedgerId(), userId);
        }
        return active.size();
    }

    private static StockPostRequestVO request(Long tenantId, String userId, Long receiptId, String receiptNo,
            LocalDate receiptDt, Long receiptDetailId, Long materialId, Long warehouseId, String locationCode,
            BigDecimal qty, Long lotId) {
        StockPostRequestVO request = new StockPostRequestVO();
        request.setTenantId(tenantId);
        request.setPostingDt(receiptDt);
        request.setIoType(IO_TYPE);
        request.setQty(qty);
        request.setWarehouseId(warehouseId);
        // 미지정은 빈 문자열(창고별 미지정 Location 시스템 행). 사양서 20261204_014 6.2
        request.setLocationCode(locationCode == null ? "" : locationCode);
        request.setMaterialId(materialId);
        request.setLotId(lotId);
        request.setSourceType(SOURCE_TYPE);
        request.setSourceId(receiptId);
        request.setSourceDetailId(receiptDetailId);
        request.setSourceNo(receiptNo);
        request.setActorId(userId);
        return request;
    }
}
