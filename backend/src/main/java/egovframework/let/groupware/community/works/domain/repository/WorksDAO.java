package egovframework.let.groupware.community.works.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.groupware.community.works.domain.model.WorksAppVO;
import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGroupVO;

@Repository("worksDAO")
public class WorksDAO extends EgovAbstractMapper {

    public List<WorksAppVO> selectAccessibleApps(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectAccessibleApps", params);
    }

    public WorksAppVO selectAppById(Map<String, Object> params) throws Exception {
        return selectOne("WorksDAO.selectAppById", params);
    }

    /** 사용자 수준 순위(1 read, 2 write, 3 admin). 구성원이 아니거나 삭제된 표면 null. */
    public Integer selectAppLevelRank(Map<String, Object> params) throws Exception {
        return selectOne("WorksDAO.selectAppLevelRank", params);
    }

    public Long insertApp(Map<String, Object> params) throws Exception {
        return selectOne("WorksDAO.insertApp", params);
    }

    public int updateApp(Map<String, Object> params) throws Exception {
        return update("WorksDAO.updateApp", params);
    }

    public int softDeleteApp(Map<String, Object> params) throws Exception {
        return update("WorksDAO.softDeleteApp", params);
    }

    public List<WorksColumnVO> selectColumns(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectColumns", params);
    }

    public Long insertColumn(Map<String, Object> params) throws Exception {
        return selectOne("WorksDAO.insertColumn", params);
    }

    public int updateColumn(Map<String, Object> params) throws Exception {
        return update("WorksDAO.updateColumn", params);
    }

    public int updateColumnAutoFrom(Map<String, Object> params) throws Exception {
        return update("WorksDAO.updateColumnAutoFrom", params);
    }

    public int softDeleteColumn(Map<String, Object> params) throws Exception {
        return update("WorksDAO.softDeleteColumn", params);
    }

    public int countRowsWithValue(Map<String, Object> params) throws Exception {
        Integer count = selectOne("WorksDAO.countRowsWithValue", params);
        return count == null ? 0 : count;
    }

    public int countRowsWithOption(Map<String, Object> params) throws Exception {
        Integer count = selectOne("WorksDAO.countRowsWithOption", params);
        return count == null ? 0 : count;
    }

    public List<WorkspaceGroupVO> selectGroups(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectGroups", params);
    }

    public List<Map<String, Object>> selectMembers(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectMembers", params);
    }

    public int deleteGroupsByApp(Map<String, Object> params) throws Exception {
        return delete("WorksDAO.deleteGroupsByApp", params);
    }

    public Long insertGroup(Map<String, Object> params) throws Exception {
        return selectOne("WorksDAO.insertGroup", params);
    }

    public int insertMember(Map<String, Object> params) throws Exception {
        return insert("WorksDAO.insertMember", params);
    }

    public List<WorksRowVO> selectRows(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectRows", params);
    }

    public int countRows(Map<String, Object> params) throws Exception {
        Integer count = selectOne("WorksDAO.countRows", params);
        return count == null ? 0 : count;
    }

    public Long insertRow(Map<String, Object> params) throws Exception {
        return selectOne("WorksDAO.insertRow", params);
    }

    public int countRowInApp(Map<String, Object> params) throws Exception {
        return selectOne("WorksDAO.countRowInApp", params);
    }

    public int updateRow(Map<String, Object> params) throws Exception {
        return update("WorksDAO.updateRow", params);
    }

    public int softDeleteRow(Map<String, Object> params) throws Exception {
        return update("WorksDAO.softDeleteRow", params);
    }

    public List<Map<String, Object>> selectUserNames(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectUserNames", params);
    }

    public List<Map<String, Object>> selectDepartmentNames(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectDepartmentNames", params);
    }

    public List<Map<String, Object>> selectChartData(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectChartData", params);
    }

    /** 내가 저장한 차트 설정(JSON). 저장한 적이 없으면 null. */
    public String selectChartSettings(Map<String, Object> params) throws Exception {
        return selectOne("WorksDAO.selectChartSettings", params);
    }

    public int upsertChartSettings(Map<String, Object> params) throws Exception {
        return insert("WorksDAO.upsertChartSettings", params);
    }

    public int deleteChartSettings(Map<String, Object> params) throws Exception {
        return delete("WorksDAO.deleteChartSettings", params);
    }

    public int updateAppNotify(Map<String, Object> params) throws Exception {
        return update("WorksDAO.updateAppNotify", params);
    }

    public List<WorksRowVO> selectRowValues(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectRowValues", params);
    }

    /** ids 중 표를 조회할 수 있는 사용자. */
    public List<Long> selectReaderUserIds(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectReaderUserIds", params);
    }

    public Long insertNotify(Map<String, Object> params) throws Exception {
        return selectOne("WorksDAO.insertNotify", params);
    }

    public List<Map<String, Object>> selectImportUsers(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectImportUsers", params);
    }

    public List<Map<String, Object>> selectImportDepartments(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectImportDepartments", params);
    }
}
