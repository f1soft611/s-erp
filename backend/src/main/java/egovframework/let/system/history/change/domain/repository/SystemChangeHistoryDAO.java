package egovframework.let.system.history.change.domain.repository;

import java.util.List;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.system.history.change.domain.model.SystemChangeHistoryRowVO;
import egovframework.let.system.history.change.domain.model.SystemChangeHistorySearchVO;
import egovframework.let.system.history.change.domain.model.SystemChangeHistoryVO;

/**
 * 업무 변경 이력 데이터 접근 클래스
 * @author S-ERP
 * @since 2026.12.01
 * @version 1.0
 */
@Repository("systemChangeHistoryDAO")
public class SystemChangeHistoryDAO extends EgovAbstractMapper {

    private static final String NS = "SystemChangeHistoryDAO.";

    public void insert(SystemChangeHistoryVO vo) throws Exception {
        insert(NS + "insertChangeHistory", vo);
    }

    public List<SystemChangeHistoryRowVO> selectList(SystemChangeHistorySearchVO search) throws Exception {
        return selectList(NS + "selectChangeHistoryList", search);
    }

    public long selectCount(SystemChangeHistorySearchVO search) throws Exception {
        Number count = selectOne(NS + "selectChangeHistoryCount", search);
        return count == null ? 0L : count.longValue();
    }

    public List<SystemChangeHistoryRowVO> selectDocumentList(SystemChangeHistorySearchVO search) throws Exception {
        return selectList(NS + "selectDocumentHistoryList", search);
    }

    public long selectDocumentCount(SystemChangeHistorySearchVO search) throws Exception {
        Number count = selectOne(NS + "selectDocumentHistoryCount", search);
        return count == null ? 0L : count.longValue();
    }
}
