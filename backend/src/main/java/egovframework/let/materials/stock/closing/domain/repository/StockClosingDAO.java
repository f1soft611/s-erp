package egovframework.let.materials.stock.closing.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.materials.stock.closing.domain.model.StockClosingVO;

/**
 * 재고입출마감 이력(tb_stock_closing) 데이터 접근 클래스.
 *
 * @author S-ERP
 * @since 2026.12.07
 * @version 1.0
 */
@Repository("stockClosingDAO")
public class StockClosingDAO extends EgovAbstractMapper {

    private static final String NS = "StockClosingDAO.";

    /** 테넌트의 최신 마감 이력 1행. 없으면 null. */
    public StockClosingVO selectLatest(Long tenantId) throws Exception {
        return selectOne(NS + "selectLatest", tenantId);
    }

    /** 마감 이력 목록(최신순). params: tenantId, limit */
    public List<StockClosingVO> selectHistory(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectHistory", params);
    }

    /** 마감 이력 1행을 추가하고 ID를 돌려준다. */
    public Long insertClosing(Map<String, Object> params) throws Exception {
        return selectOne(NS + "insertClosing", params);
    }
}
