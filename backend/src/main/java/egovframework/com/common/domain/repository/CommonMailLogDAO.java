package egovframework.com.common.domain.repository;

import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.com.common.domain.model.CommonMailHistorySearchVO;
import egovframework.com.common.domain.model.CommonMailHistoryVO;
import egovframework.com.common.domain.model.CommonMailLogVO;

@Repository("commonMailLogDAO")
public class CommonMailLogDAO extends EgovAbstractMapper {

    public Long insertMailLog(CommonMailLogVO vo) throws Exception {
        return (Long) selectOne("CommonMailLogDAO.insertMailLog", vo);
    }

    public void updateMailStatus(Long mailId, String statusCd, String failReason, Date sentAt) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("mailId", mailId);
        params.put("statusCd", statusCd);
        params.put("failReason", failReason);
        params.put("sentAt", sentAt);
        update("CommonMailLogDAO.updateMailStatus", params);
    }

    /** 같은 공유·같은 수신자에게 최근 minutes분 안에 보낸(요청 중 포함, 실패 제외) 메일 수 */
    public int countRecentMails(Long shareId, String recipientEmail, int minutes) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("shareId", shareId);
        params.put("recipientEmail", recipientEmail);
        params.put("minutes", minutes);
        Integer count = (Integer) selectOne("CommonMailLogDAO.countRecentMails", params);
        return count == null ? 0 : count.intValue();
    }

    public List<CommonMailHistoryVO> selectMailHistoryList(CommonMailHistorySearchVO search) throws Exception {
        return selectList("CommonMailLogDAO.selectMailHistoryList", search);
    }

    public int countMailHistory(CommonMailHistorySearchVO search) throws Exception {
        Integer count = (Integer) selectOne("CommonMailLogDAO.countMailHistory", search);
        return count == null ? 0 : count.intValue();
    }

    /** 트래킹 픽셀 최초 로드만 기록한다. 새로 기록했으면 true, 이미 기록됐거나 없는 토큰이면 false. */
    public boolean markPixelOpen(String trackToken) throws Exception {
        return update("CommonMailLogDAO.markPixelOpen", trackToken) > 0;
    }
}
