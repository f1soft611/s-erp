package egovframework.let.materials.stock.status.domain.repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.materials.stock.status.domain.model.StockLedgerRowVO;
import egovframework.let.materials.stock.status.domain.model.StockStatusRowVO;

/**
 * 재고현황 조회를 위한 테넌트 범위 MyBatis 읽기 전용 데이터 접근 클래스.
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Repository("stockStatusDAO")
public class StockStatusDAO extends EgovAbstractMapper {

    private static final String NS = "StockStatusDAO.";

    /** 보기 단위(groupBy)에 맞는 현재고 행을 조회한다. */
    public List<StockStatusRowVO> selectStatusRows(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectStatusRows", params);
    }

    /** 테넌트 범위에서 사용 가능한 창고인지 확인한다. */
    public boolean existsWarehouse(Map<String, Object> params) throws Exception {
        Boolean exists = selectOne(NS + "existsWarehouse", params);
        return Boolean.TRUE.equals(exists);
    }

    /** 테넌트 범위에서 삭제되지 않은 품목인지 확인한다. */
    public boolean existsMaterial(Map<String, Object> params) throws Exception {
        Boolean exists = selectOne(NS + "existsMaterial", params);
        return Boolean.TRUE.equals(exists);
    }

    /** 조건에 맞는 수불 이력의 부호 적용 합계를 조회한다. */
    public BigDecimal selectLedgerBalance(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectLedgerBalance", params);
    }

    /** 조건에 맞는 최신 수불 이력을 limitRows건까지 최신순으로 조회한다. */
    public List<StockLedgerRowVO> selectLedgerRows(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectLedgerRows", params);
    }
}
