package egovframework.let.pr.processdefect.domain.repository;

import java.util.List;
import java.util.Map;
import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;
import egovframework.let.pr.processdefect.domain.model.DefectItemVO;
import egovframework.let.pr.processdefect.domain.model.DefectProcessVO;
import egovframework.let.pr.processdefect.domain.model.ProcessDefectLinkVO;
import egovframework.let.pr.processdefect.domain.model.UnitOptionVO;

@Repository("processDefectDAO")
public class ProcessDefectDAO extends EgovAbstractMapper {
    public List<DefectItemVO> listDefectItems(Long tenantId) {
        return selectList("ProcessDefectDAO.listDefectItems", tenantId);
    }

    public Long insertDefectItem(Map<String, Object> params) {
        return selectOne("ProcessDefectDAO.insertDefectItem", params);
    }

    public int updateDefectItem(Map<String, Object> params) {
        return update("ProcessDefectDAO.updateDefectItem", params);
    }

    public int deleteDefectItem(Map<String, Object> params) {
        return delete("ProcessDefectDAO.deleteDefectItem", params);
    }

    public boolean existsUnitCode(Map<String, Object> params) {
        Integer count = selectOne("ProcessDefectDAO.countUnitCode", params);
        return count != null && count > 0;
    }

    public List<UnitOptionVO> listUnits(Long tenantId) {
        return selectList("ProcessDefectDAO.listUnits", tenantId);
    }

    public List<DefectProcessVO> listProcesses(Long tenantId) {
        return selectList("ProcessDefectDAO.listProcesses", tenantId);
    }

    public List<ProcessDefectLinkVO> listProcessDefectItems(Map<String, Object> params) {
        return selectList("ProcessDefectDAO.listProcessDefectItems", params);
    }

    public Long insertProcessDefectItem(Map<String, Object> params) {
        return selectOne("ProcessDefectDAO.insertProcessDefectItem", params);
    }

    public int deleteProcessDefectItem(Map<String, Object> params) {
        return delete("ProcessDefectDAO.deleteProcessDefectItem", params);
    }
}
