package egovframework.let.co.master.workday.service;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import egovframework.let.co.master.workday.domain.model.WeekVO;
import egovframework.let.co.master.workday.domain.model.WorkdayGenerateRequestVO;
import egovframework.let.co.master.workday.domain.model.WorkdaySaveRequestVO;
import egovframework.let.co.master.workday.domain.model.WorkdayVO;

public interface WorkdayService {

    List<WorkdayVO> listWorkdays(Long tenantId, int year) throws Exception;

    List<WeekVO> listWeeks(Long tenantId, String from, String to) throws Exception;

    /** 달력 표시용: 근무일이 아닌 날(휴무·특근)만, 메모 없이 돌려준다. 최대 62일. */
    List<WorkdayVO> listCalendarDays(Long tenantId, String from, String to) throws Exception;

    boolean hasWorkdays(Long tenantId, int year) throws Exception;

    void saveWorkdays(Long tenantId, Long currentUserId, WorkdaySaveRequestVO payload) throws Exception;

    /** 공휴일 API 를 부르기 전에 막을 수 있는 오류(연도, 요일, 기존 데이터)를 확인한다. */
    void checkGeneratable(Long tenantId, WorkdayGenerateRequestVO payload) throws Exception;

    void generateWorkdays(Long tenantId, Long currentUserId, WorkdayGenerateRequestVO payload,
            Map<LocalDate, String> holidays) throws Exception;

    /** 생성된 연도의 공휴일 날짜만 갱신하고 실제 변경 건수를 돌려준다. 직접 수정한 날짜는 유지한다. */
    int refreshHolidays(Long tenantId, Long currentUserId, int year, Map<LocalDate, String> holidays)
            throws Exception;
}
