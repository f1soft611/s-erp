package egovframework.let.co.master.workday.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.co.master.workday.domain.model.WeekVO;
import egovframework.let.co.master.workday.domain.model.WorkdayVO;

@Repository("workdayDAO")
public class WorkdayDAO extends EgovAbstractMapper {

    public List<WorkdayVO> selectWorkdayList(Map<String, Object> params) throws Exception {
        return selectList("WorkdayDAO.selectWorkdayList", params);
    }

    public int selectWorkdayCount(Map<String, Object> params) throws Exception {
        Integer count = selectOne("WorkdayDAO.selectWorkdayCount", params);
        return count == null ? 0 : count;
    }

    public List<WeekVO> selectWeekList(Map<String, Object> params) throws Exception {
        return selectList("WorkdayDAO.selectWeekList", params);
    }

    public List<WorkdayVO> selectCalendarDayList(Map<String, Object> params) throws Exception {
        return selectList("WorkdayDAO.selectCalendarDayList", params);
    }

    public String selectCompanyHolidayName(Long tenantId) throws Exception {
        return selectOne("WorkdayDAO.selectCompanyHolidayName", tenantId);
    }

    public int updateWorkday(Map<String, Object> params) throws Exception {
        return update("WorkdayDAO.updateWorkday", params);
    }

    public void upsertGeneratedWorkday(Map<String, Object> params) throws Exception {
        insert("WorkdayDAO.upsertGeneratedWorkday", params);
    }

    public void upsertWeek(Map<String, Object> params) throws Exception {
        insert("WorkdayDAO.upsertWeek", params);
    }

    public int applyHoliday(Map<String, Object> params) throws Exception {
        return update("WorkdayDAO.applyHoliday", params);
    }
}
