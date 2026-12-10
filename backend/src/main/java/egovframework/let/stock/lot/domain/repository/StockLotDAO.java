package egovframework.let.stock.lot.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.stock.lot.domain.model.StockLotVO;

/**
 * 범용 재고 LOT 조회(읽기 전용) MyBatis 데이터 접근 클래스.
 *
 * @author S-ERP
 * @since 2026.12.09
 * @version 1.0
 */
@Repository("stockLotDAO")
public class StockLotDAO extends EgovAbstractMapper {

    private static final String NS = "StockLotDAO.";

    /** 품목·창고(선택: Location)의 현재고 행(수량 0 포함)을 조회한다. availableQty에 현재고를 담는다. */
    public List<StockLotVO> selectStockLots(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectStockLots", params);
    }

    /** 지정 원천 문서의 유효(미역분개) 출고 수량을 Location·LOT별로 조회한다. availableQty에 수량을 담는다. */
    public List<StockLotVO> selectSourceOutboundQty(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectSourceOutboundQty", params);
    }
}
