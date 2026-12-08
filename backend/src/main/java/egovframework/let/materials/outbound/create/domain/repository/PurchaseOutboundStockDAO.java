package egovframework.let.materials.outbound.create.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundStockLotVO;

/**
 * 출고 LOT 도움창·FEFO 제안용 재고 LOT 조회(읽기 전용) MyBatis 데이터 접근 클래스.
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Repository("purchaseOutboundStockDAO")
public class PurchaseOutboundStockDAO extends EgovAbstractMapper {

    private static final String NS = "PurchaseOutboundStockDAO.";

    /** 품목·창고(선택: Location)의 재고 있는 LOT 행을 FEFO 순으로 조회한다. */
    public List<PurchaseOutboundStockLotVO> selectStockLots(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectStockLots", params);
    }
}
