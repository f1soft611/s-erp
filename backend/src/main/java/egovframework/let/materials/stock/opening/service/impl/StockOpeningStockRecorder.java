package egovframework.let.materials.stock.opening.service.impl;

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
 * 기초재고와 LOT·재고를 잇는 부품. 기초재고 서비스의 트랜잭션 안에서 호출된다.
 * 사양서 docs/spec/20261205/20261205_001_기초재고입력_상세사양서.md 5절
 * <ul>
 * <li>등록: LOT 발급 → 수불 이력(OPENING, +) → 현재고 증가</li>
 * <li>수정: 새 값으로 먼저 기록한 뒤 기존 유효 이력을 반대분개</li>
 * <li>취소·행 제거: 유효 이력을 반대분개</li>
 * </ul>
 * 클래스 이름이 *Impl이 아니어서 전역 트랜잭션 Advisor 대상이 아니며, 호출한 기초재고 트랜잭션에 그대로 참여한다.
 */
@Component("stockOpeningStockRecorder")
public class StockOpeningStockRecorder {

    static final String SOURCE_TYPE = "STOCK_OPENING";
    static final String IO_TYPE = "OPENING";

    private final MaterialLotService materialLotService;
    private final StockLedgerService stockLedgerService;

    public StockOpeningStockRecorder(MaterialLotService materialLotService, StockLedgerService stockLedgerService) {
        this.materialLotService = materialLotService;
        this.stockLedgerService = stockLedgerService;
    }

    /**
     * 교착 방지: 이 기초재고 문서가 이미 건드린 현재고 행과 옮겨 갈 행을 고정 순서로 먼저 잠근다. 수정·취소에서 재고를 바꾸기 전에 호출한다.
     * @param planned 새 창고·Location으로 옮기는 계획(relocation 키)
     */
    public void lockStock(Long tenantId, Long openingId, List<StockUnitKeyVO> planned) throws Exception {
        stockLedgerService.lockOnhand(tenantId, SOURCE_TYPE, openingId, planned);
    }

    /** 행에 쓸 LOT를 발급한다(관리품목은 새 LOT, 미관리 품목은 X+품목코드). 입고일 자리에 기준일을 쓴다. */
    public MaterialLotVO issueLot(Long tenantId, String userId, Long materialId, LocalDate manufactureDt,
            LocalDate openingDt) throws Exception {
        return materialLotService.issueLot(tenantId, materialId, manufactureDt, openingDt, userId);
    }

    /** 새 기초재고 행을 재고에 더한다. */
    public void recordOpening(Long tenantId, String userId, Long openingId, String openingNo, LocalDate openingDt,
            Long detailId, Long materialId, Long warehouseId, String locationCode, BigDecimal qty, Long lotId)
            throws Exception {
        stockLedgerService.post(request(tenantId, userId, openingId, openingNo, openingDt, detailId, materialId,
                warehouseId, locationCode, qty, lotId));
    }

    /**
     * 수정된 행을 다시 기록한다. 기존 유효 이력이 없으면 아무것도 하지 않는다.
     * 새 값을 먼저 더한 뒤 기존 이력을 반대분개하므로, 일부가 이미 출고되었어도 남은 재고 범위에서 수량을 줄일 수 있다.
     * @return 다시 기록했으면 true
     */
    public boolean repostDetail(Long tenantId, String userId, Long openingId, String openingNo, LocalDate openingDt,
            Long detailId, Long materialId, Long warehouseId, String locationCode, BigDecimal qty) throws Exception {
        List<StockLedgerVO> active = stockLedgerService.listActiveBySource(tenantId, SOURCE_TYPE, detailId);
        if (active.isEmpty()) {
            return false;
        }
        Long lotId = active.get(0).getLotId();
        stockLedgerService.post(request(tenantId, userId, openingId, openingNo, openingDt, detailId, materialId,
                warehouseId, locationCode, qty, lotId));
        for (StockLedgerVO row : active) {
            stockLedgerService.reverse(tenantId, row.getStockLedgerId(), userId);
        }
        return true;
    }

    /**
     * 행의 유효 이력을 모두 반대분개한다(행 제거·취소).
     * @return 반대분개한 이력 건수
     */
    public int reverseDetail(Long tenantId, String userId, Long detailId) throws Exception {
        List<StockLedgerVO> active = stockLedgerService.listActiveBySource(tenantId, SOURCE_TYPE, detailId);
        for (StockLedgerVO row : active) {
            stockLedgerService.reverse(tenantId, row.getStockLedgerId(), userId);
        }
        return active.size();
    }

    private static StockPostRequestVO request(Long tenantId, String userId, Long openingId, String openingNo,
            LocalDate openingDt, Long detailId, Long materialId, Long warehouseId, String locationCode,
            BigDecimal qty, Long lotId) {
        StockPostRequestVO request = new StockPostRequestVO();
        request.setTenantId(tenantId);
        request.setPostingDt(openingDt);
        request.setIoType(IO_TYPE);
        request.setQty(qty);
        request.setWarehouseId(warehouseId);
        request.setLocationCode(locationCode == null ? "" : locationCode);
        request.setMaterialId(materialId);
        request.setLotId(lotId);
        request.setSourceType(SOURCE_TYPE);
        request.setSourceId(openingId);
        request.setSourceDetailId(detailId);
        request.setSourceNo(openingNo);
        request.setActorId(userId);
        return request;
    }
}
