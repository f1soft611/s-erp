package egovframework.let.materials.stock.closing.service;

import java.util.List;

import egovframework.let.materials.stock.closing.domain.model.StockClosingSaveRequestVO;
import egovframework.let.materials.stock.closing.domain.model.StockClosingVO;

/**
 * 재고입출마감 지정·해제·조회 서비스. 마감일 이전 입출고 제한은 StockLedgerService가 이 이력을 읽어 적용한다.
 *
 * @author S-ERP
 * @since 2026.12.07
 * @version 1.0
 */
public interface StockClosingService {

    /** 정책(STOCK_CLOSING_TYPE)의 마감 기준: day / month / year. */
    String getClosingType(Long tenantId) throws Exception;

    /** 현재 마감 행. 마감이 없거나 해제 상태면 null. */
    StockClosingVO getCurrent(Long tenantId) throws Exception;

    /** 마감 이력(최신순, 최대 50건). */
    List<StockClosingVO> listHistory(Long tenantId) throws Exception;

    /** 정책 기준에 맞는 값으로 마감을 지정한다. 마감일은 서버가 계산한다. */
    StockClosingVO close(Long tenantId, String userId, StockClosingSaveRequestVO request) throws Exception;

    /** 마감을 해제한다. 이미 마감이 없으면 409. */
    StockClosingVO release(Long tenantId, String userId) throws Exception;
}
