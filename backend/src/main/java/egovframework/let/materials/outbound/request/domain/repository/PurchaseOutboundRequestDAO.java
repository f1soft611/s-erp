package egovframework.let.materials.outbound.request.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestDetailVO;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestVO;
import egovframework.let.materials.request.create.domain.model.PurchaseRequestRequesterVO;

/**
 * 자재출고의뢰 등록/조회/수정/삭제를 위한 테넌트 범위 MyBatis 데이터 접근 클래스.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
@Repository("purchaseOutboundRequestDAO")
public class PurchaseOutboundRequestDAO extends EgovAbstractMapper {

    private static final String NS = "PurchaseOutboundRequestDAO.";

    /** 로그인 코드에 대응하는 사용자 ID와 부서 ID를 조회한다. */
    public PurchaseRequestRequesterVO selectRequester(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectRequester", params);
    }

    /** 테넌트 범위의 사용 중 품목 계정 코드를 조회한다. 품목이 없거나 삭제됐으면 null. */
    public String selectMaterialTypeCode(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectMaterialTypeCode", params);
    }

    /** 테넌트 범위에서 사용 중인 사용용도 공통코드인지 확인한다. */
    public boolean existsUseType(Map<String, Object> params) throws Exception {
        Boolean exists = selectOne(NS + "existsUseType", params);
        return Boolean.TRUE.equals(exists);
    }

    /** 테넌트 범위에서 사용 가능한 창고인지 확인한다. */
    public boolean existsWarehouse(Map<String, Object> params) throws Exception {
        Boolean exists = selectOne(NS + "existsWarehouse", params);
        return Boolean.TRUE.equals(exists);
    }

    /** 자재출고의뢰 헤더를 저장하고 생성된 ID를 반환한다. */
    public Long insertRequestHeader(Map<String, Object> params) throws Exception {
        return selectOne(NS + "insertRequestHeader", params);
    }

    /** 자재출고의뢰 상세를 저장하고 생성된 ID를 반환한다. */
    public Long insertRequestDetail(Map<String, Object> params) throws Exception {
        return selectOne(NS + "insertRequestDetail", params);
    }

    /** 사용 중인 자재출고의뢰 헤더를 이름 정보와 함께 조회한다. */
    public PurchaseOutboundRequestVO selectRequest(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectRequest", params);
    }

    /** 수정/삭제 전 사용 중인 자재출고의뢰 헤더를 잠그고 조회한다. */
    public PurchaseOutboundRequestVO selectRequestForUpdate(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectRequestForUpdate", params);
    }

    /** 출고 등록과 동시에 변경되지 않도록 의뢰 상세 행을 잠근다. */
    public List<Long> lockRequestDetails(Map<String, Object> params) throws Exception {
        return selectList(NS + "lockRequestDetails", params);
    }

    /** 자재출고의뢰 상세를 순번 순으로 출고 합계와 함께 조회한다. */
    public List<PurchaseOutboundRequestDetailVO> selectRequestDetails(Map<String, Object> params)
            throws Exception {
        return selectList(NS + "selectRequestDetails", params);
    }

    /** 자재출고의뢰 헤더의 의뢰일과 비고를 수정한다. */
    public int updateRequestHeader(Map<String, Object> params) throws Exception {
        return update(NS + "updateRequestHeader", params);
    }

    /** 순번 재배치 전 기존 상세 순번을 임시 범위로 옮긴다. */
    public int shiftDetailLineNos(Map<String, Object> params) throws Exception {
        return update(NS + "shiftDetailLineNos", params);
    }

    /** 자재출고의뢰 상세 한 행을 수정한다. */
    public int updateRequestDetail(Map<String, Object> params) throws Exception {
        return update(NS + "updateRequestDetail", params);
    }

    /** 잠긴 행의 업무 값은 그대로 두고 순번만 바꾼다. */
    public int updateDetailLineNo(Map<String, Object> params) throws Exception {
        return update(NS + "updateDetailLineNo", params);
    }

    /** 자재출고의뢰 상세 한 행을 삭제한다. */
    public int deleteRequestDetail(Map<String, Object> params) throws Exception {
        return delete(NS + "deleteRequestDetail", params);
    }

    /** 자재출고의뢰 헤더를 미사용(취소) 처리한다. */
    public int softDeleteRequestHeader(Map<String, Object> params) throws Exception {
        return update(NS + "softDeleteRequestHeader", params);
    }
}
