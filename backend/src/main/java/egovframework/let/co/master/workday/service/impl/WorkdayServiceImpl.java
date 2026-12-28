package egovframework.let.co.master.workday.service.impl;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.time.temporal.IsoFields;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import egovframework.let.co.master.workday.domain.model.WeekVO;
import egovframework.let.co.master.workday.domain.model.WorkdayGenerateRequestVO;
import egovframework.let.co.master.workday.domain.model.WorkdaySaveRequestVO;
import egovframework.let.co.master.workday.domain.model.WorkdayVO;
import egovframework.let.co.master.workday.domain.repository.WorkdayDAO;
import egovframework.let.co.master.workday.service.WorkdayService;

@Service("workdayService")
public class WorkdayServiceImpl extends EgovAbstractServiceImpl implements WorkdayService {

    private static final Set<String> DAY_TYPES = new HashSet<>(Arrays.asList(
            "WORK", "PUBLIC_HOLIDAY", "COMPANY_HOLIDAY", "SUBSTITUTE_HOLIDAY", "SPECIAL_WORK"));
    private static final int MAX_TEXT_LENGTH = 100;
    private static final int MIN_YEAR = 2000;
    private static final int MAX_YEAR = 2100;
    private static final int MAX_CALENDAR_DAYS = 62;

    private final WorkdayDAO workdayDAO;

    public WorkdayServiceImpl(WorkdayDAO workdayDAO) {
        this.workdayDAO = workdayDAO;
    }

    @Override
    public List<WorkdayVO> listWorkdays(Long tenantId, int year) throws Exception {
        return workdayDAO.selectWorkdayList(yearParams(tenantId, year));
    }

    @Override
    public List<WorkdayVO> listCalendarDays(Long tenantId, String from, String to) throws Exception {
        validateTenantId(tenantId);
        long days = ChronoUnit.DAYS.between(parseDate(from), parseDate(to));
        if (days < 0 || days > MAX_CALENDAR_DAYS) {
            throw new IllegalArgumentException("조회 기간이 올바르지 않습니다.");
        }
        Map<String, Object> params = tenantParams(tenantId);
        params.put("from", from.trim());
        params.put("to", to.trim());
        return workdayDAO.selectCalendarDayList(params);
    }

    @Override
    public boolean hasWorkdays(Long tenantId, int year) throws Exception {
        return workdayDAO.selectWorkdayCount(yearParams(tenantId, year)) > 0;
    }

    @Override
    public List<WeekVO> listWeeks(Long tenantId, String from, String to) throws Exception {
        validateTenantId(tenantId);
        if (parseDate(from).isAfter(parseDate(to))) {
            throw new IllegalArgumentException("시작일이 종료일보다 늦습니다.");
        }
        Map<String, Object> params = tenantParams(tenantId);
        params.put("from", from.trim());
        params.put("to", to.trim());
        return workdayDAO.selectWeekList(params);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void saveWorkdays(Long tenantId, Long currentUserId, WorkdaySaveRequestVO payload) throws Exception {
        validateTenantId(tenantId);
        List<WorkdayVO> items = payload == null || payload.getItems() == null
                ? Collections.<WorkdayVO>emptyList() : payload.getItems();
        for (WorkdayVO item : items) {
            validateItem(item);
        }
        for (WorkdayVO item : items) {
            Map<String, Object> params = dayParams(tenantId, currentUserId, item.getWorkdayDate().trim(),
                    item.getDayType(), trimToNull(item.getDayName()));
            params.put("workMemo", trimToNull(item.getMemo()));
            // 생성하지 않은 날짜는 0건 갱신이 된다.
            workdayDAO.updateWorkday(params);
        }
    }

    @Override
    public void checkGeneratable(Long tenantId, WorkdayGenerateRequestVO payload) throws Exception {
        validateTenantId(tenantId);
        validateYear(payload == null ? null : payload.getYear());
        for (Integer day : offDays(payload)) {
            if (day == null || day < 0 || day > 6) {
                throw new IllegalArgumentException("휴무 요일은 0(일) ~ 6(토) 이어야 합니다.");
            }
        }
        if (!payload.isOverwrite() && hasWorkdays(tenantId, payload.getYear())) {
            throw new IllegalArgumentException(payload.getYear() + "년 업무일이 이미 있습니다.");
        }
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void generateWorkdays(Long tenantId, Long currentUserId, WorkdayGenerateRequestVO payload,
            Map<LocalDate, String> holidays) throws Exception {
        checkGeneratable(tenantId, payload);
        Set<Integer> offDays = offDays(payload);
        String companyHolidayName = workdayDAO.selectCompanyHolidayName(tenantId);
        int year = payload.getYear();

        // 연 1회 관리자 작업이라 날짜별 upsert 로 충분하다.
        for (LocalDate date = LocalDate.of(year, 1, 1); date.getYear() == year; date = date.plusDays(1)) {
            String holidayName = holidays.get(date);
            // DayOfWeek 는 월=1 ~ 일=7 이므로 %7 로 일=0 ~ 토=6 에 맞춘다.
            boolean offDay = offDays.contains(date.getDayOfWeek().getValue() % 7);
            String type = holidayName != null ? holidayType(holidayName) : offDay ? "COMPANY_HOLIDAY" : "WORK";
            String name = holidayName != null ? holidayName : offDay ? companyHolidayName : null;
            Map<String, Object> params = dayParams(tenantId, currentUserId, date.toString(), type, name);
            params.put("workSource", holidayName != null ? "API" : "PATTERN");
            workdayDAO.upsertGeneratedWorkday(params);
        }
        saveWeeks(tenantId, currentUserId, year);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public int refreshHolidays(Long tenantId, Long currentUserId, int year, Map<LocalDate, String> holidays)
            throws Exception {
        if (!hasWorkdays(tenantId, year)) {
            throw new IllegalArgumentException(year + "년 업무일을 먼저 생성해 주세요.");
        }
        int updated = 0;
        for (Map.Entry<LocalDate, String> holiday : holidays.entrySet()) {
            updated += workdayDAO.applyHoliday(dayParams(tenantId, currentUserId, holiday.getKey().toString(),
                    holidayType(holiday.getValue()), holiday.getValue()));
        }
        return updated;
    }

    /** ISO 8601: 월요일 시작, 1월 4일이 들어 있는 주가 1주차(52 또는 53주). */
    private void saveWeeks(Long tenantId, Long currentUserId, int year) throws Exception {
        for (LocalDate monday = LocalDate.of(year, 1, 4).with(DayOfWeek.MONDAY);
                monday.get(IsoFields.WEEK_BASED_YEAR) == year;
                monday = monday.plusWeeks(1)) {
            Map<String, Object> params = tenantParams(tenantId);
            params.put("userId", currentUserId);
            params.put("year", year);
            params.put("week", monday.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR));
            params.put("fromDate", monday.toString());
            params.put("toDate", monday.plusDays(6).toString());
            workdayDAO.upsertWeek(params);
        }
    }

    private static Set<Integer> offDays(WorkdayGenerateRequestVO payload) {
        return payload.getWeeklyOffDays() == null
                ? Collections.<Integer>emptySet() : new HashSet<>(payload.getWeeklyOffDays());
    }

    private static String holidayType(String holidayName) {
        return holidayName.contains("대체") ? "SUBSTITUTE_HOLIDAY" : "PUBLIC_HOLIDAY";
    }

    private static Map<String, Object> tenantParams(Long tenantId) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        return params;
    }

    private static Map<String, Object> yearParams(Long tenantId, int year) {
        validateTenantId(tenantId);
        validateYear(year);
        Map<String, Object> params = tenantParams(tenantId);
        params.put("year", year);
        return params;
    }

    private static Map<String, Object> dayParams(Long tenantId, Long currentUserId, String date,
            String type, String name) {
        Map<String, Object> params = tenantParams(tenantId);
        params.put("userId", currentUserId);
        params.put("workDate", date);
        params.put("workType", type);
        params.put("workName", name);
        return params;
    }

    private static void validateTenantId(Long tenantId) {
        if (tenantId == null || tenantId <= 0) {
            throw new IllegalArgumentException("테넌트 정보를 확인할 수 없습니다.");
        }
    }

    private static void validateYear(Integer year) {
        if (year == null || year < MIN_YEAR || year > MAX_YEAR) {
            throw new IllegalArgumentException("연도는 2000 ~ 2100 사이여야 합니다.");
        }
    }

    private static void validateItem(WorkdayVO item) {
        if (item == null) {
            throw new IllegalArgumentException("저장할 날짜가 없습니다.");
        }
        parseDate(item.getWorkdayDate());
        if (!DAY_TYPES.contains(item.getDayType())) {
            throw new IllegalArgumentException("지원하지 않는 유형입니다: " + item.getDayType());
        }
        if (length(item.getDayName()) > MAX_TEXT_LENGTH) {
            throw new IllegalArgumentException("휴일명은 100자까지 입력할 수 있습니다.");
        }
        if (length(item.getMemo()) > MAX_TEXT_LENGTH) {
            throw new IllegalArgumentException("메모는 100자까지 입력할 수 있습니다.");
        }
    }

    private static LocalDate parseDate(String value) {
        if (!StringUtils.hasText(value)) {
            throw new IllegalArgumentException("날짜는 필수입니다.");
        }
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException ex) {
            throw new IllegalArgumentException("날짜 형식이 올바르지 않습니다: " + value, ex);
        }
    }

    private static int length(String value) {
        return value == null ? 0 : value.trim().length();
    }

    private static String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
