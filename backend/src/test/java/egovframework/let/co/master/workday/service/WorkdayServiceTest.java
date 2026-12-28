package egovframework.let.co.master.workday.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import egovframework.let.co.master.workday.domain.model.WorkdayGenerateRequestVO;
import egovframework.let.co.master.workday.domain.model.WorkdaySaveRequestVO;
import egovframework.let.co.master.workday.domain.model.WorkdayVO;
import egovframework.let.co.master.workday.domain.repository.WorkdayDAO;
import egovframework.let.co.master.workday.service.impl.WorkdayServiceImpl;

class WorkdayServiceTest {

    private final WorkdayDAO dao = mock(WorkdayDAO.class);
    private final List<Map<String, Object>> days = new ArrayList<>();
    private final List<Map<String, Object>> weeks = new ArrayList<>();
    private WorkdayService service;

    @BeforeEach
    void setUp() throws Exception {
        service = new WorkdayServiceImpl(dao);
        org.mockito.Mockito.doAnswer(call -> days.add(call.getArgument(0))).when(dao).upsertGeneratedWorkday(anyMap());
        org.mockito.Mockito.doAnswer(call -> weeks.add(call.getArgument(0))).when(dao).upsertWeek(anyMap());
    }

    private WorkdayGenerateRequestVO request(int year, Integer... offDays) {
        WorkdayGenerateRequestVO request = new WorkdayGenerateRequestVO();
        request.setYear(year);
        request.setWeeklyOffDays(Arrays.asList(offDays));
        return request;
    }

    private Map<String, Object> day(String date) {
        return days.stream().filter(row -> date.equals(row.get("workDate"))).findFirst().get();
    }

    @Test
    void generatesEveryDayOfTheYearWithWeeklyOffDays() throws Exception {
        when(dao.selectCompanyHolidayName(1L)).thenReturn("회사휴일");

        service.generateWorkdays(1L, 9L, request(2028, 0, 6), Collections.emptyMap());

        assertThat(days).hasSize(366);
        assertThat(day("2028-01-01")).containsEntry("workType", "COMPANY_HOLIDAY")
                .containsEntry("workName", "회사휴일").containsEntry("workSource", "PATTERN")
                .containsEntry("tenantId", 1L).containsEntry("userId", 9L);
        assertThat(day("2028-01-03")).containsEntry("workType", "WORK").containsEntry("workName", null);
    }

    @Test
    void publicHolidayWinsOverWeeklyOffDay() throws Exception {
        Map<LocalDate, String> holidays = new LinkedHashMap<>();
        holidays.put(LocalDate.of(2026, 3, 1), "삼일절");
        holidays.put(LocalDate.of(2026, 3, 2), "대체공휴일(삼일절)");

        service.generateWorkdays(1L, 9L, request(2026, 0, 6), holidays);

        assertThat(day("2026-03-01")).containsEntry("workType", "PUBLIC_HOLIDAY").containsEntry("workSource", "API");
        assertThat(day("2026-03-02")).containsEntry("workType", "SUBSTITUTE_HOLIDAY");
    }

    @Test
    void buildsIsoWeeks() throws Exception {
        service.generateWorkdays(1L, 9L, request(2026), Collections.emptyMap());

        assertThat(weeks).hasSize(53);
        assertThat(weeks.get(0)).containsEntry("week", 1).containsEntry("fromDate", "2025-12-29")
                .containsEntry("toDate", "2026-01-04");
    }

    @Test
    void refusesToOverwriteWithoutConfirmation() throws Exception {
        when(dao.selectWorkdayCount(anyMap())).thenReturn(365);

        assertThatThrownBy(() -> service.generateWorkdays(1L, 9L, request(2026), Collections.emptyMap()))
                .isInstanceOf(IllegalArgumentException.class).hasMessage("2026년 업무일이 이미 있습니다.");
        assertThat(days).isEmpty();
    }

    @Test
    void validatesYearAndWeekday() {
        assertThatThrownBy(() -> service.checkGeneratable(1L, request(1999)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.checkGeneratable(1L, request(2026, 7)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsInvalidRowsBeforeSavingAny() throws Exception {
        WorkdayVO valid = item("2026-01-05", "WORK", null);
        for (WorkdayVO invalid : Arrays.asList(item("2026-13-01", "WORK", null), item("2026-01-06", "HOLIDAY", null),
                item("2026-01-06", "WORK", String.join("", Collections.nCopies(101, "가"))))) {
            WorkdaySaveRequestVO request = new WorkdaySaveRequestVO();
            request.setItems(Arrays.asList(valid, invalid));
            assertThatThrownBy(() -> service.saveWorkdays(1L, 9L, request))
                    .isInstanceOf(IllegalArgumentException.class);
        }
        verify(dao, never()).updateWorkday(anyMap());
    }

    @Test
    void refreshAppliesOnlyHolidaysAndCountsChangedRows() throws Exception {
        when(dao.selectWorkdayCount(anyMap())).thenReturn(365);
        List<Map<String, Object>> applied = new ArrayList<>();
        when(dao.applyHoliday(anyMap())).thenAnswer(call -> {
            applied.add(call.getArgument(0));
            return applied.size() == 1 ? 1 : 0;
        });
        Map<LocalDate, String> holidays = new LinkedHashMap<>();
        holidays.put(LocalDate.of(2027, 1, 1), "1월1일");
        holidays.put(LocalDate.of(2027, 8, 16), "대체공휴일(광복절)");

        assertThat(service.refreshHolidays(1L, 9L, 2027, holidays)).isEqualTo(1);
        assertThat(applied).hasSize(2);
        assertThat(applied.get(0)).containsEntry("tenantId", 1L).containsEntry("workDate", "2027-01-01")
                .containsEntry("workType", "PUBLIC_HOLIDAY").containsEntry("workName", "1월1일");
        assertThat(applied.get(1)).containsEntry("workType", "SUBSTITUTE_HOLIDAY");
    }

    @Test
    void refreshNeedsAGeneratedYear() throws Exception {
        assertThatThrownBy(() -> service.refreshHolidays(1L, 9L, 2027, Collections.emptyMap()))
                .isInstanceOf(IllegalArgumentException.class).hasMessage("2027년 업무일을 먼저 생성해 주세요.");
        verify(dao, never()).applyHoliday(anyMap());
    }

    @Test
    void validatesWeekRangeAndTenant() {
        assertThatThrownBy(() -> service.listWeeks(1L, "2026-02-01", "2026-01-01"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.listWorkdays(null, 2026)).isInstanceOf(IllegalArgumentException.class);
    }

    private WorkdayVO item(String date, String type, String memo) {
        WorkdayVO item = new WorkdayVO();
        item.setWorkdayDate(date);
        item.setDayType(type);
        item.setMemo(memo);
        return item;
    }

    @Test
    void calendarDaysRejectReversedOrTooLongRange() {
        WorkdayServiceImpl service = new WorkdayServiceImpl(org.mockito.Mockito.mock(
                egovframework.let.co.master.workday.domain.repository.WorkdayDAO.class));
        org.assertj.core.api.Assertions.assertThatThrownBy(
                () -> service.listCalendarDays(9L, "2027-02-01", "2027-01-01"))
                .isInstanceOf(IllegalArgumentException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(
                () -> service.listCalendarDays(9L, "2027-01-01", "2028-01-01"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
