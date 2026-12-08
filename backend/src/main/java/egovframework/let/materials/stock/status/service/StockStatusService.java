package egovframework.let.materials.stock.status.service;

import egovframework.let.materials.stock.status.domain.model.StockLedgerResultVO;
import egovframework.let.materials.stock.status.domain.model.StockStatusResultVO;
import egovframework.let.materials.stock.status.domain.model.StockStatusSearchVO;

/**
 * 재고현황(현재고·수불 이력) 읽기 전용 조회 서비스.
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
public interface StockStatusService {

    /** 보기 단위·조건에 맞는 현재고를 조회한다. */
    StockStatusResultVO listStatus(Long tenantId, StockStatusSearchVO search) throws Exception;

    /** 재고 단위(또는 품목·창고 합산)의 수불 이력과 합계를 조회한다. */
    StockLedgerResultVO listLedger(Long tenantId, Long warehouseId, Long materialId, String locationCode,
            Long lotId) throws Exception;
}
