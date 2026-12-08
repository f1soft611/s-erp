package egovframework.let.materials.outbound.create.service;

import java.math.BigDecimal;
import java.util.List;

import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundLotSuggestionVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundStockLotVO;

/**
 * 출고 LOT 도움창과 FEFO 분할 제안 조회 서비스(조회 전용, 저장 시 출고 서비스가 다시 검증한다).
 * 사양서 docs/spec/20261205/20261205_002_출고재고연결_상세사양서.md 5절
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
public interface PurchaseOutboundStockService {

    /**
     * 품목·창고(선택: Location)에서 재고 있는 LOT 행을 FEFO 순으로 조회한다.
     * @param excludeOutboundId 수정 중인 출고(그 출고의 기존 수량을 현재고에 되돌려 계산, 선택)
     */
    List<PurchaseOutboundStockLotVO> listStockLots(Long tenantId, Long materialId, Long warehouseId,
            String locationCode, Long excludeOutboundId) throws Exception;

    /**
     * 의뢰 품목의 필요 수량을 FEFO로 채운 분할 제안을 만든다. 재고가 모자라면 가능한 만큼만 채우고 부족 수량을 돌려준다.
     * @param qty 채울 수량(없으면 의뢰 잔량)
     */
    PurchaseOutboundLotSuggestionVO suggestLots(Long tenantId, Long requestDetailId, Long warehouseId, BigDecimal qty,
            Long excludeOutboundId) throws Exception;
}
