package egovframework.let.materials.outbound.status.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.materials.outbound.status.domain.model.PurchaseOutboundHistoryVO;
import egovframework.let.materials.outbound.status.domain.model.PurchaseOutboundStatusVO;

/**
 * 출고의뢰별출고현황 조회 MyBatis 데이터 접근 클래스.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
@Repository("purchaseOutboundStatusDAO")
public class PurchaseOutboundStatusDAO extends EgovAbstractMapper {

    /** 테넌트 범위의 출고의뢰 현황을 의뢰 상세 행 단위로 조회한다. */
    public List<PurchaseOutboundStatusVO> selectOutboundStatusList(Map<String, Object> params) throws Exception {
        return selectList("PurchaseOutboundStatusDAO.selectOutboundStatusList", params);
    }

    /** 출고의뢰 한 건의 출고 이력(취소 포함)을 조회한다. */
    public List<PurchaseOutboundHistoryVO> selectOutboundHistory(Map<String, Object> params) throws Exception {
        return selectList("PurchaseOutboundStatusDAO.selectOutboundHistory", params);
    }
}
