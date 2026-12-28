package egovframework.let.groupware.schedule.domain.repository;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.groupware.schedule.domain.model.ScheduleSaveVO;
import egovframework.let.groupware.schedule.domain.model.ScheduleShareVO;
import egovframework.let.groupware.schedule.domain.model.ScheduleVO;

@Repository("scheduleDAO")
public class ScheduleDAO extends EgovAbstractMapper {

    public List<ScheduleVO> selectSchedules(Long tenantId, Long userId, String startDate, String endDate) {
        Map<String, Object> params = owner(tenantId, userId);
        params.put("startDate", startDate);
        params.put("endDate", endDate);
        return selectList("ScheduleDAO.selectSchedules", params);
    }

    public ScheduleVO selectSchedule(Long tenantId, Long userId, Long scheduleId) {
        Map<String, Object> params = owner(tenantId, userId);
        params.put("scheduleId", scheduleId);
        return selectOne("ScheduleDAO.selectSchedule", params);
    }

    public List<ScheduleShareVO> selectShares(Long tenantId, List<Long> scheduleIds) {
        Map<String, Object> params = tenant(tenantId);
        params.put("scheduleIds", scheduleIds);
        return selectList("ScheduleDAO.selectShares", params);
    }

    public Long insertSchedule(Long tenantId, Long userId, ScheduleSaveVO input) {
        return selectOne("ScheduleDAO.insertSchedule", values(tenantId, userId, input));
    }

    public int updateSchedule(Long tenantId, Long userId, Long scheduleId, ScheduleSaveVO input) {
        Map<String, Object> params = values(tenantId, userId, input);
        params.put("scheduleId", scheduleId);
        return update("ScheduleDAO.updateSchedule", params);
    }

    public void deleteSchedule(Long tenantId, Long scheduleId) {
        Map<String, Object> params = tenant(tenantId);
        params.put("scheduleId", scheduleId);
        delete("ScheduleDAO.deleteSchedule", params);
    }

    public void deleteShares(Long tenantId, Long scheduleId) {
        Map<String, Object> params = tenant(tenantId);
        params.put("scheduleId", scheduleId);
        delete("ScheduleDAO.deleteShares", params);
    }

    public void insertShare(Long tenantId, Long scheduleId, Long userId) {
        Map<String, Object> params = owner(tenantId, userId);
        params.put("scheduleId", scheduleId);
        insert("ScheduleDAO.insertShare", params);
    }

    public int countActiveUsers(Long tenantId, List<Long> userIds) {
        Map<String, Object> params = tenant(tenantId);
        params.put("userIds", userIds);
        return selectOne("ScheduleDAO.countActiveUsers", params);
    }

    public int countCompanyPermission(Long tenantId, String loginCode) {
        Map<String, Object> params = tenant(tenantId);
        params.put("loginCode", loginCode);
        return selectOne("ScheduleDAO.countCompanyPermission", params);
    }

    private Map<String, Object> tenant(Long tenantId) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        return params;
    }

    private Map<String, Object> owner(Long tenantId, Long userId) {
        Map<String, Object> params = tenant(tenantId);
        params.put("userId", userId);
        return params;
    }

    private Map<String, Object> values(Long tenantId, Long userId, ScheduleSaveVO input) {
        Map<String, Object> params = owner(tenantId, userId);
        params.put("scopeCode", input.getScopeCode());
        params.put("title", input.getTitle());
        params.put("scheduleDate", input.getScheduleDate());
        params.put("startTime", input.getStartTime());
        params.put("endTime", input.getEndTime());
        params.put("place", input.getPlace());
        params.put("content", input.getContent());
        return params;
    }
}
