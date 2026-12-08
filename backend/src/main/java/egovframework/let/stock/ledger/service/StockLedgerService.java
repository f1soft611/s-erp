package egovframework.let.stock.ledger.service;

import java.util.List;

import egovframework.let.stock.ledger.domain.model.StockLedgerVO;
import egovframework.let.stock.ledger.domain.model.StockPostRequestVO;
import egovframework.let.stock.ledger.domain.model.StockUnitKeyVO;

/**
 * 재고 반영 공통 서비스. 수불 이력(tb_stock_ledger)과 현재고(tb_stock_onhand)는 이 서비스로만 바꾼다.
 * 업무 서비스(입고·출고 등)가 자신의 트랜잭션 안에서 호출한다.
 * 상세: docs/spec/20261204/20261204_012_입고재고연결_상세사양서.md 1절
 * @author S-ERP
 * @since 2026.12.04
 * @version 1.0
 */
public interface StockLedgerService {

    /**
     * 수불 1건을 기록하고 현재고를 증감한다.
     * @throws org.springframework.web.server.ResponseStatusException 400 입력 오류, 409 재고 부족
     */
    StockLedgerVO post(StockPostRequestVO request) throws Exception;

    /** 원천 상세의 유효 이력(반대분개 아님, 아직 반대분개되지 않음)을 잠가서 조회한다. */
    List<StockLedgerVO> listActiveBySource(Long tenantId, String sourceType, Long sourceDetailId) throws Exception;

    /**
     * 이력 1건을 반대분개한다(같은 유형·수량·재고 단위, 반대 부호). 현재고도 반대로 증감한다.
     * @throws org.springframework.web.server.ResponseStatusException 404 이력 없음, 409 이미 반대분개됨·반대분개 행·재고 부족
     */
    StockLedgerVO reverse(Long tenantId, Long stockLedgerId, String actorId) throws Exception;

    /**
     * 교착 방지: 한 업무 트랜잭션이 현재고를 바꾸기 전에, 건드릴 현재고 행을 (창고, Location, 품목, LOT) 순으로 정렬해
     * 한꺼번에 잠근다. 모든 업무가 같은 순서로 잠그므로 서로 반대 순서로 기다리는 일이 없다.
     * 잠글 대상 = 원천 문서가 이미 건드린 키(sourceId가 있을 때) + plannedKeys. 행이 아직 없으면 건너뛴다.
     * 반드시 post/reverse 호출 전에, 같은 트랜잭션에서 호출한다.
     * @param plannedKeys 새로 반영할 키(LOT 없는 relocation 키는 원천 상세의 LOT로 보충). null 가능
     */
    void lockOnhand(Long tenantId, String sourceType, Long sourceId, List<StockUnitKeyVO> plannedKeys) throws Exception;
}
