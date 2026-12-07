package egovframework.let.stock.ledger.domain.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.stock.ledger.domain.model.StockLedgerVO;
import egovframework.let.stock.ledger.domain.model.StockUnitKeyVO;

/**
 * 재고 수불 이력(tb_stock_ledger)·현재고(tb_stock_onhand) DAO.
 * @author S-ERP
 * @since 2026.12.04
 * @version 1.0
 */
@Repository("stockLedgerDAO")
public class StockLedgerDAO extends EgovAbstractMapper {

    private static final String NS = "StockLedgerDAO.";

    /** 현재 재고마감일(포함). 마감이 없거나 해제 상태면 null. */
    public LocalDate selectClosedUntil(Long tenantId) throws Exception {
        return selectOne(NS + "selectClosedUntil", tenantId);
    }

    /** 수불 이력 1행을 추가하고 ID를 돌려준다. */
    public Long insertLedger(StockLedgerVO ledger) throws Exception {
        return selectOne(NS + "insertLedger", ledger);
    }

    /** 현재고 증가(없으면 행 생성). */
    public int addOnhand(Map<String, Object> params) throws Exception {
        return update(NS + "addOnhand", params);
    }

    /** 현재고 감소. stock_qty >= qty 인 행만 갱신하며 부족하면 0. */
    public int subtractOnhand(Map<String, Object> params) throws Exception {
        return update(NS + "subtractOnhand", params);
    }

    /** 원천 상세의 유효 이력(반대분개 아님, 아직 반대분개되지 않음)을 잠가서 조회한다. */
    public List<StockLedgerVO> selectActiveBySource(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectActiveBySource", params);
    }

    /** 이력 1건을 잠가서 조회한다. */
    public StockLedgerVO selectLedgerForUpdate(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectLedgerForUpdate", params);
    }

    public boolean existsReversal(Map<String, Object> params) throws Exception {
        Boolean exists = selectOne(NS + "existsReversal", params);
        return exists != null && exists;
    }

    /** 원천 문서(또는 상세)의 수불 이력이 건드린 현재고 키(중복 제거). */
    public List<StockUnitKeyVO> selectOnhandKeysBySource(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectOnhandKeysBySource", params);
    }

    /** 현재고 행 1개를 잠근다(행이 없으면 아무것도 잠그지 않는다). */
    public void lockOnhandRow(Map<String, Object> params) throws Exception {
        selectList(NS + "lockOnhandRow", params);
    }
}
