package egovframework.let.system.history.access.domain.repository;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.system.history.access.domain.model.SystemAccessLogRowVO;
import egovframework.let.system.history.access.domain.model.SystemAccessLogSearchVO;
import egovframework.let.system.history.access.domain.model.SystemAccessLogVO;
import egovframework.let.system.history.access.domain.model.SystemAccessMenuVO;

/**
 * 시스템 접속 이력 데이터 접근 클래스
 * @author S-ERP
 * @since 2026.11.30
 * @version 1.0
 */
@Repository("systemAccessLogDAO")
public class SystemAccessLogDAO extends EgovAbstractMapper {

    private static final String NS = "SystemAccessLogDAO.";

    public void insert(SystemAccessLogVO vo) throws Exception {
        insert(NS + "insertAccessLog", vo);
    }

    /** 테넌트의 사용 중 메뉴를 URL(뒤 슬래시 무시)로 1건 조회한다. 없으면 null. */
    public SystemAccessMenuVO selectMenuByUrl(Long tenantId, String url) throws Exception {
        Map<String, Object> param = new HashMap<String, Object>();
        param.put("tenantId", tenantId);
        param.put("url", url);
        return selectOne(NS + "selectMenuByUrl", param);
    }

    public List<SystemAccessLogRowVO> selectList(SystemAccessLogSearchVO search) throws Exception {
        return selectList(NS + "selectAccessLogList", search);
    }

    public long selectCount(SystemAccessLogSearchVO search) throws Exception {
        Number count = selectOne(NS + "selectAccessLogCount", search);
        return count == null ? 0L : count.longValue();
    }
}
