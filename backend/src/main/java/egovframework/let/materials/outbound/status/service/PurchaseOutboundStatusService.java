package egovframework.let.materials.outbound.status.service;

import java.util.List;

import egovframework.let.materials.outbound.status.domain.model.PurchaseOutboundHistoryVO;
import egovframework.let.materials.outbound.status.domain.model.PurchaseOutboundStatusSearchVO;
import egovframework.let.materials.outbound.status.domain.model.PurchaseOutboundStatusVO;

/**
 * 출고의뢰별출고현황 조회 서비스.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
public interface PurchaseOutboundStatusService {

    /** 테넌트 범위에서 검색 조건에 맞는 출고의뢰 현황을 조회한다. 의뢰일 기간은 필수다. */
    List<PurchaseOutboundStatusVO> selectOutboundStatusList(Long tenantId, PurchaseOutboundStatusSearchVO search)
            throws Exception;

    /** 출고의뢰 한 건의 출고 이력을 조회한다. 정상·취소 출고를 모두 돌려준다. */
    List<PurchaseOutboundHistoryVO> selectOutboundHistory(Long tenantId, Long purchaseOutboundRequestId)
            throws Exception;
}
