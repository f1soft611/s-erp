package egovframework.let.materials.outbound.create.service;

import java.time.LocalDate;
import java.util.List;

import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundCandidateVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundSaveRequestVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundVO;

/**
 * 자재출고 대상 조회/등록/조회/수정/취소 서비스.
 *
 * @author S-ERP
 * @since 2026.11.25
 * @version 1.0
 */
public interface PurchaseOutboundService {

    /** 불출요청일 기간과 통합검색으로 잔량이 남은 의뢰 품목을 조회한다. */
    List<PurchaseOutboundCandidateVO> listCandidates(Long tenantId, LocalDate fromDt, LocalDate toDt,
            String keyword) throws Exception;

    /** 의뢰 품목을 묶어 자재출고를 등록한다. 잔량 초과 출고는 거부한다. */
    PurchaseOutboundVO createOutbound(Long tenantId, String userId, PurchaseOutboundSaveRequestVO payload)
            throws Exception;

    /** 테넌트 범위에서 자재출고 헤더와 상세를 조회한다. 취소된 출고도 조회한다. */
    PurchaseOutboundVO getOutbound(Long tenantId, Long purchaseOutboundId) throws Exception;

    /** 마감 전 자재출고를 수정한다. */
    PurchaseOutboundVO updateOutbound(Long tenantId, String userId, Long purchaseOutboundId,
            PurchaseOutboundSaveRequestVO payload) throws Exception;

    /** 마감 전 자재출고를 취소한다. 취소하면 의뢰 잔량이 복원된다. */
    void cancelOutbound(Long tenantId, String userId, Long purchaseOutboundId) throws Exception;
}
