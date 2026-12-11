package egovframework.let.stock.lot.service;

import java.math.BigDecimal;
import java.util.List;

import egovframework.let.stock.lot.domain.model.StockLotSuggestionVO;
import egovframework.let.stock.lot.domain.model.StockLotVO;

/**
 * 범용 재고 LOT 조회·FEFO 분할 제안 서비스 인터페이스. 조회 전용이며 재고를 바꾸지 않는다.
 *
 * @author S-ERP
 * @since 2026.12.09
 * @version 1.0
 */
public interface StockLotService {

    /**
     * 품목·창고(선택: Location)의 가용 LOT 행을 FEFO 순으로 조회한다.
     * excludeSourceType·excludeSourceId가 있으면 그 문서의 유효 출고 수량을 가용에 되돌린다.
     */
    List<StockLotVO> listStockLots(Long tenantId, Long materialId, Long warehouseId, String locationCode,
            String excludeSourceType, Long excludeSourceId) throws Exception;

    /** 필요 수량을 FEFO 순으로 채운 분할 제안을 만든다. 모자라면 가능한 만큼 채우고 shortageQty를 기록한다. */
    StockLotSuggestionVO suggestLots(Long tenantId, Long materialId, Long warehouseId, BigDecimal qty,
            String excludeSourceType, Long excludeSourceId) throws Exception;

    /**
     * 필요 수량을 FEFO 순으로 채우되 각 LOT 배정을 qtyScale 소수 자리로 내림하고 남은 수량은 다음 LOT로 넘긴다.
     * qtyScale이 null이면 6인자 메서드와 같다. 범위(0~6) 밖이거나 qty의 소수 자릿수가 더 크면 400.
     */
    StockLotSuggestionVO suggestLots(Long tenantId, Long materialId, Long warehouseId, BigDecimal qty,
            String excludeSourceType, Long excludeSourceId, Integer qtyScale) throws Exception;
}
