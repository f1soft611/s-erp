package egovframework.let.groupware.schedule.service;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.schedule.domain.model.ScheduleListVO;
import egovframework.let.groupware.schedule.domain.model.ScheduleSaveVO;
import egovframework.let.groupware.schedule.domain.model.ScheduleVO;

public interface ScheduleService {
    ScheduleListVO list(LoginVO user, String startDate, String endDate) throws Exception;

    ScheduleVO create(LoginVO user, ScheduleSaveVO input) throws Exception;

    ScheduleVO update(LoginVO user, long scheduleId, ScheduleSaveVO input) throws Exception;

    void delete(LoginVO user, long scheduleId) throws Exception;
}
