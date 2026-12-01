package egovframework.com.common.domain.repository;

import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.com.common.domain.model.CommonShareLinkVO;

@Repository("commonShareDAO")
public class CommonShareDAO extends EgovAbstractMapper {

    public Long insertShare(CommonShareLinkVO vo) throws Exception {
        return (Long) selectOne("CommonShareDAO.insertShare", vo);
    }

    public CommonShareLinkVO selectShareByToken(String token) throws Exception {
        return (CommonShareLinkVO) selectOne("CommonShareDAO.selectShareByToken", token);
    }

    public CommonShareLinkVO selectShareById(Long tenantId, Long shareId) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("shareId", shareId);
        return (CommonShareLinkVO) selectOne("CommonShareDAO.selectShareById", params);
    }

    public List<CommonShareLinkVO> selectShareListByDocument(Long tenantId, String docType, Long docRefId)
            throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("docType", docType);
        params.put("docRefId", docRefId);
        return selectList("CommonShareDAO.selectShareListByDocument", params);
    }

    /** 만료된 공유를 자동으로 닫는다(canceled_by = SYSTEM_EXPIRED). 닫은 건수를 돌려준다. */
    public int closeExpiredShares(Long tenantId, String docType, Long docRefId, Date now) throws Exception {
        return update("CommonShareDAO.closeExpiredShares", documentParams(tenantId, docType, docRefId, now));
    }

    /** 취소되지 않았고 아직 만료되지 않은 공유 수 */
    public int countActiveShares(Long tenantId, String docType, Long docRefId, Date now) throws Exception {
        Integer count = (Integer) selectOne("CommonShareDAO.countActiveShares",
                documentParams(tenantId, docType, docRefId, now));
        return count == null ? 0 : count.intValue();
    }

    private Map<String, Object> documentParams(Long tenantId, String docType, Long docRefId, Date now) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("docType", docType);
        params.put("docRefId", docRefId);
        params.put("now", now);
        return params;
    }

    public int cancelShare(Long tenantId, Long shareId, String canceledBy) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("shareId", shareId);
        params.put("canceledBy", canceledBy);
        return update("CommonShareDAO.cancelShare", params);
    }

    /**
     * 코드 비교 전에 시도 1회를 한 문장으로 예약하고 예약 후 횟수를 돌려준다. 잠금 중이면 0(예약 불가).
     * 잠금이 풀렸으면 1부터 다시 세고, 횟수가 maxFail에 닿으면 lockedUntil을 기록한다.
     * 동시 요청이 몰려도 maxFail회를 넘겨 비교할 수 없다.
     */
    public int reserveAttempt(Long shareId, int maxFail, Date now, Date lockedUntil) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("shareId", shareId);
        params.put("maxFail", maxFail);
        params.put("now", now);
        params.put("lockedUntil", lockedUntil);
        Integer count = (Integer) selectOne("CommonShareDAO.reserveAttempt", params);
        return count == null ? 0 : count.intValue();
    }

    public void resetFailures(Long shareId) throws Exception {
        update("CommonShareDAO.resetFailures", shareId);
    }

    public void insertAccessLog(Long shareId, String eventCd, String ip, String userAgent) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("shareId", shareId);
        params.put("eventCd", eventCd);
        params.put("ip", ip);
        params.put("userAgent", userAgent);
        insert("CommonShareDAO.insertAccessLog", params);
    }
}
