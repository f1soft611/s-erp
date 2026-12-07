package egovframework.let.materials.outbound.create.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundCandidateVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundDetailVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundLotRefVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundRequestRowVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundVO;

/**
 * 자재출고 등록/조회/수정/취소를 위한 테넌트 범위 MyBatis 데이터 접근 클래스.
 *
 * @author S-ERP
 * @since 2026.11.25
 * @version 1.0
 */
@Repository("purchaseOutboundDAO")
public class PurchaseOutboundDAO extends EgovAbstractMapper {

    private static final String NS = "PurchaseOutboundDAO.";

    /** 로그인 코드에 대응하는 사용자 ID를 조회한다. 없으면 null. */
    public Long selectOutbounderId(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectOutbounderId", params);
    }

    /** 테넌트 범위에서 사용 가능한 창고인지 확인한다. */
    public boolean existsWarehouse(Map<String, Object> params) throws Exception {
        Boolean exists = selectOne(NS + "existsWarehouse", params);
        return Boolean.TRUE.equals(exists);
    }

    /** LOT 마스터(품목·LOT번호)를 조회한다. 없으면 null. */
    public PurchaseOutboundLotRefVO selectLotRef(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectLotRef", params);
    }

    /** 잔량이 남은 의뢰 품목을 조회한다. */
    public List<PurchaseOutboundCandidateVO> selectCandidates(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectCandidates", params);
    }

    /** 정상 의뢰의 상세 행을 ID 순서로 잠근다. 같은 행에 대한 동시 출고·의뢰 수정을 직렬화한다. */
    public List<Long> lockRequestRows(Map<String, Object> params) throws Exception {
        return selectList(NS + "lockRequestRows", params);
    }

    /**
     * 잠근 의뢰 상세 행의 상태를 조회한다. 잠금과 다른 문장으로 실행해 다른 트랜잭션이 방금 커밋한 출고도 합계에 포함한다.
     * 다른 출고 합계는 excludeOutboundId 출고를 제외해 계산한다.
     */
    public List<PurchaseOutboundRequestRowVO> selectRequestRows(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectRequestRows", params);
    }

    /** 자재출고 헤더를 저장하고 생성된 ID를 반환한다. */
    public Long insertOutboundHeader(Map<String, Object> params) throws Exception {
        return selectOne(NS + "insertOutboundHeader", params);
    }

    /** 자재출고 상세를 저장하고 생성된 ID를 반환한다. */
    public Long insertOutboundDetail(Map<String, Object> params) throws Exception {
        return selectOne(NS + "insertOutboundDetail", params);
    }

    /** 자재출고 헤더를 이름 정보와 함께 조회한다. 취소된 출고도 조회한다. */
    public PurchaseOutboundVO selectOutbound(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectOutbound", params);
    }

    /** 수정/취소 전 정상 자재출고 헤더를 잠그고 조회한다. */
    public PurchaseOutboundVO selectOutboundForUpdate(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectOutboundForUpdate", params);
    }

    /** 자재출고 상세를 순번 순으로 의뢰 정보와 함께 조회한다. */
    public List<PurchaseOutboundDetailVO> selectOutboundDetails(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectOutboundDetails", params);
    }

    /** 자재출고 헤더의 출고일과 비고를 수정한다. */
    public int updateOutboundHeader(Map<String, Object> params) throws Exception {
        return update(NS + "updateOutboundHeader", params);
    }

    /** 순번 재배치 전 기존 상세 순번을 임시 범위로 옮긴다. */
    public int shiftDetailLineNos(Map<String, Object> params) throws Exception {
        return update(NS + "shiftDetailLineNos", params);
    }

    /** 자재출고 상세 한 행을 수정한다. */
    public int updateOutboundDetail(Map<String, Object> params) throws Exception {
        return update(NS + "updateOutboundDetail", params);
    }

    /** 값은 그대로 두고 순번만 바꾼다. */
    public int updateDetailLineNo(Map<String, Object> params) throws Exception {
        return update(NS + "updateDetailLineNo", params);
    }

    /** 재고 키(Location·LOT)를 비운다. 같은 출고 안에서 행끼리 키를 맞바꿀 때 유일 제약 충돌을 피하기 위한 임시 단계다. */
    public int clearDetailStockKey(Map<String, Object> params) throws Exception {
        return update(NS + "clearDetailStockKey", params);
    }

    /** 자재출고 상세 한 행을 삭제한다. */
    public int deleteOutboundDetail(Map<String, Object> params) throws Exception {
        return delete(NS + "deleteOutboundDetail", params);
    }

    /** 자재출고 헤더를 취소 처리한다. */
    public int cancelOutboundHeader(Map<String, Object> params) throws Exception {
        return update(NS + "cancelOutboundHeader", params);
    }
}
