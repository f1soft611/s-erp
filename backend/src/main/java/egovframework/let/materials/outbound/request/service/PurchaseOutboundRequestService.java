package egovframework.let.materials.outbound.request.service;

import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestSaveRequestVO;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestVO;

/**
 * 자재출고의뢰 등록/조회/수정/삭제 서비스.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
public interface PurchaseOutboundRequestService {

    /** 로그인 사용자를 요청자로 자재출고의뢰를 등록한다. */
    PurchaseOutboundRequestVO createRequest(Long tenantId, String userId,
            PurchaseOutboundRequestSaveRequestVO payload) throws Exception;

    /** 테넌트 범위에서 자재출고의뢰 헤더와 상세를 조회한다. */
    PurchaseOutboundRequestVO getRequest(Long tenantId, Long purchaseOutboundRequestId) throws Exception;

    /** 자재출고의뢰를 수정한다. 출고 이력이 있는 행은 수정·삭제할 수 없다. */
    PurchaseOutboundRequestVO updateRequest(Long tenantId, String userId, Long purchaseOutboundRequestId,
            PurchaseOutboundRequestSaveRequestVO payload) throws Exception;

    /** 모든 행에 출고 이력이 없을 때 자재출고의뢰를 미사용(취소) 처리한다. */
    void deleteRequest(Long tenantId, String userId, Long purchaseOutboundRequestId) throws Exception;
}
