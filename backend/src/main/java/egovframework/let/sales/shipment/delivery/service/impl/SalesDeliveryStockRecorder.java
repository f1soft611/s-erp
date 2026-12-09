package egovframework.let.sales.shipment.delivery.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Component;

import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO;
import egovframework.let.stock.ledger.domain.model.StockLedgerVO;
import egovframework.let.stock.ledger.domain.model.StockPostRequestVO;
import egovframework.let.stock.ledger.domain.model.StockUnitKeyVO;
import egovframework.let.stock.ledger.service.StockLedgerService;
import egovframework.let.stock.lot.domain.model.StockLotVO;
import egovframework.let.stock.lot.service.StockLotService;

/**
 * 납품(출하)과 재고(수불 이력·현재고)를 잇는 부품. 납품 서비스의 트랜잭션 안에서 호출된다.
 * 사양서 docs/spec/20261209/20261209_004_납품등록재고연계_상세사양서.md 3.4절
 * <ul>
 * <li>원천: source_type = io_type = SALES_DELIVERY, source_id = 납품 ID, source_detail_id = LOT 배정 행 ID</li>
 * <li>등록: LOT 배정 행마다 출고(-) 1건. 재고가 부족하면 409가 전파된다.</li>
 * <li>수정·삭제: LOT 배정 행의 유효 이력을 반대분개한다(원 수불일자 기준 재고마감 검사는 공통 서비스가 한다).</li>
 * </ul>
 * 클래스 이름이 *Impl이 아니어서 전역 트랜잭션 Advisor 대상이 아니며, 호출한 납품 트랜잭션에 그대로 참여한다.
 */
@Component("salesDeliveryStockRecorder")
public class SalesDeliveryStockRecorder {

    public static final String SOURCE_TYPE = "SALES_DELIVERY";
    public static final String IO_TYPE = "SALES_DELIVERY";

    private final StockLedgerService stockLedgerService;
    private final StockLotService stockLotService;

    public SalesDeliveryStockRecorder(StockLedgerService stockLedgerService, StockLotService stockLotService) {
        this.stockLedgerService = stockLedgerService;
        this.stockLotService = stockLotService;
    }

    /**
     * 교착 방지: 이 납품이 건드릴 현재고 행을 (창고, Location, 품목, LOT) 순으로 먼저 잠근다.
     * 가용 재고 확인·수불 기록·반대분개보다 먼저 호출한다.
     * @param deliveryId 기존 납품 ID(신규 등록은 null). 있으면 이 납품이 이미 건드린 키도 함께 잠근다.
     * @param planned 새로 반영할 키
     */
    public void lockStock(Long tenantId, Long deliveryId, List<StockUnitKeyVO> planned) throws Exception {
        stockLedgerService.lockOnhand(tenantId, SOURCE_TYPE, deliveryId, planned);
    }

    /**
     * 요청한 LOT 배정을 모두 채울 가용 재고가 있는지 판단한다(잠금 후 호출).
     * 같은 (Location, LOT)이 여러 번 나오면 합산해서 비교한다.
     * @param excludeDeliveryId 있으면 그 납품의 유효 출고 수량을 가용에 되돌려 계산한다(수정 시 재기록 전 복원분).
     */
    public boolean hasEnough(Long tenantId, Long materialId, Long warehouseId, List<SalesDeliveryLotRequestVO> lots,
            Long excludeDeliveryId) throws Exception {
        if (lots == null || lots.isEmpty()) {
            return true;
        }
        List<StockLotVO> available = stockLotService.listStockLots(tenantId, materialId, warehouseId, null,
                excludeDeliveryId == null ? null : SOURCE_TYPE, excludeDeliveryId);
        Map<String, BigDecimal> availableByKey = new HashMap<String, BigDecimal>();
        if (available != null) {
            for (StockLotVO lot : available) {
                String key = key(lot.getLotId(), lot.getLocationCode());
                availableByKey.put(key, add(availableByKey.get(key), lot.getAvailableQty()));
            }
        }
        Map<String, BigDecimal> requested = new HashMap<String, BigDecimal>();
        for (SalesDeliveryLotRequestVO lot : lots) {
            String key = key(lot.getLotId(), lot.getLocationCode());
            requested.put(key, add(requested.get(key), lot.getQty()));
        }
        for (Map.Entry<String, BigDecimal> entry : requested.entrySet()) {
            BigDecimal have = availableByKey.get(entry.getKey());
            if (have == null || have.compareTo(entry.getValue()) < 0) {
                return false;
            }
        }
        return true;
    }

    /** LOT 배정 행 1건을 재고에서 뺀다. 재고 부족(409)·재고마감 기간(400)은 공통 서비스가 거부한다. */
    public void recordOutbound(Long tenantId, String userId, Long deliveryId, String deliveryNo, LocalDate postingDt,
            Long lotRowId, Long materialId, Long warehouseId, String locationCode, Long lotId, BigDecimal qty)
            throws Exception {
        StockPostRequestVO request = new StockPostRequestVO();
        request.setTenantId(tenantId);
        request.setPostingDt(postingDt);
        request.setIoType(IO_TYPE);
        request.setQty(qty);
        request.setWarehouseId(warehouseId);
        request.setLocationCode(locationCode == null ? "" : locationCode);
        request.setMaterialId(materialId);
        request.setLotId(lotId);
        request.setSourceType(SOURCE_TYPE);
        request.setSourceId(deliveryId);
        request.setSourceDetailId(lotRowId);
        request.setSourceNo(deliveryNo);
        request.setActorId(userId);
        stockLedgerService.post(request);
    }

    /**
     * LOT 배정 행의 유효 이력을 모두 반대분개해 재고를 복원한다(수정 전 복원·삭제).
     * @return 반대분개한 이력 건수
     */
    public int reverseLot(Long tenantId, String userId, Long lotRowId) throws Exception {
        List<StockLedgerVO> active = stockLedgerService.listActiveBySource(tenantId, SOURCE_TYPE, lotRowId);
        for (StockLedgerVO row : active) {
            stockLedgerService.reverse(tenantId, row.getStockLedgerId(), userId);
        }
        return active.size();
    }

    private static String key(Long lotId, String locationCode) {
        return lotId + "|" + (locationCode == null ? "" : locationCode.trim());
    }

    private static BigDecimal add(BigDecimal left, BigDecimal right) {
        BigDecimal base = left == null ? BigDecimal.ZERO : left;
        return right == null ? base : base.add(right);
    }
}
