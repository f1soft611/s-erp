package egovframework.let.co.master.workday.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.co.master.workday.service.WorkdayService;
import egovframework.let.co.master.workday.service.impl.HolidayApiException;
import egovframework.let.co.master.workday.service.impl.PublicHolidayClient;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

class WorkdayApiControllerTest {

    private static final String PATH = "/api/v1/co/master/workday";
    private static final String GENERATE = "{\"year\":2027,\"weeklyOffDays\":[0,6],\"includePublicHolidays\":true}";

    private final WorkdayService workdays = mock(WorkdayService.class);
    private final PublicHolidayClient holidays = mock(PublicHolidayClient.class);
    private final SystemMenuService menus = mock(SystemMenuService.class);
    private final LoginVO user = new LoginVO();
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        user.setTenantId(9L);
        user.setId("test-login");
        user.setUniqId("101");
        user.setRoleId(7L);
        mvc = MockMvcBuilders
                .standaloneSetup(new WorkdayApiController(new ResultVoHelper(), workdays, holidays, menus))
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver()).build();
        SecurityContextHolder.getContext()
                .setAuthentication(new UsernamePasswordAuthenticationToken(user, null, Collections.emptyList()));
    }

    @org.junit.jupiter.api.AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void deniesEveryOperationWithoutMenuPermission() throws Exception {
        allow(new MenuPermissionVO(false, false, false, false));
        for (MockHttpServletRequestBuilder request : new MockHttpServletRequestBuilder[] {
                get(PATH).param("year", "2027"),
                get(PATH + "/weeks").param("from", "2027-01-01").param("to", "2027-01-31"),
                json(put(PATH + "/batch"), "{\"items\":[]}"), json(post(PATH + "/generate"), GENERATE),
                json(post(PATH + "/refresh-holidays"), "{\"year\":2027}") }) {
            mvc.perform(request).andExpect(status().isForbidden());
        }
        verifyNoInteractions(workdays, holidays);
    }

    @Test
    void readPermissionCannotSaveOrGenerate() throws Exception {
        allow(new MenuPermissionVO(true, false, false, false));
        mvc.perform(get(PATH).param("year", "2027")).andExpect(status().isOk());
        mvc.perform(json(put(PATH + "/batch"), "{\"items\":[]}")).andExpect(status().isForbidden());
        mvc.perform(json(post(PATH + "/generate"), GENERATE)).andExpect(status().isForbidden());
    }

    @Test
    void savesWithTenantAndUserFromLogin() throws Exception {
        allow(new MenuPermissionVO(true, true, true, false));
        mvc.perform(json(put(PATH + "/batch"), "{\"items\":[]}")).andExpect(status().isOk());
        verify(workdays).saveWorkdays(eq(9L), eq(101L), any());
    }

    @Test
    void doesNotGenerateWhenTheHolidayCallFails() throws Exception {
        allow(new MenuPermissionVO(true, true, true, false));
        when(holidays.fetchHolidays(2027)).thenThrow(new HolidayApiException("공휴일 정보를 가져오지 못했습니다."));
        mvc.perform(json(post(PATH + "/generate"), GENERATE)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.resultMessage").value("공휴일 정보를 가져오지 못했습니다."));
        verify(workdays, never()).generateWorkdays(any(), any(), any(), any());
    }

    @Test
    void generatesWithoutCallingTheApiWhenHolidaysAreExcluded() throws Exception {
        allow(new MenuPermissionVO(true, true, true, false));
        mvc.perform(json(post(PATH + "/generate"), "{\"year\":2027,\"includePublicHolidays\":false}"))
                .andExpect(status().isOk());
        verifyNoInteractions(holidays);
        verify(workdays).generateWorkdays(eq(9L), eq(101L), any(), eq(Collections.emptyMap()));
    }

    @Test
    void refreshReturnsChangedCount() throws Exception {
        allow(new MenuPermissionVO(true, true, true, false));
        when(workdays.hasWorkdays(9L, 2027)).thenReturn(true);
        when(workdays.refreshHolidays(eq(9L), eq(101L), eq(2027), any())).thenReturn(3);
        mvc.perform(json(post(PATH + "/refresh-holidays"), "{\"year\":2027}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.result.updatedCount").value(3));
    }

    @Test
    void refreshOfUngeneratedYearDoesNotCallTheApi() throws Exception {
        allow(new MenuPermissionVO(true, true, true, false));
        mvc.perform(json(post(PATH + "/refresh-holidays"), "{\"year\":2027}")).andExpect(status().isBadRequest());
        verifyNoInteractions(holidays);
        verify(workdays, never()).refreshHolidays(any(), any(), anyInt(), any());
    }

    @Test
    void serviceValidationErrorsBecome400() throws Exception {
        allow(new MenuPermissionVO(true, true, true, false));
        doThrow(new IllegalArgumentException("날짜는 필수입니다.")).when(workdays).saveWorkdays(any(), any(), any());
        mvc.perform(json(put(PATH + "/batch"), "{\"items\":[{}]}")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.resultMessage").value("날짜는 필수입니다."));
    }

    /** 담당업무 달력은 업무일관리 메뉴 권한이 없는 직원도 본다. */
    @Test
    void calendarMarksNeedOnlyALogin() throws Exception {
        allow(new MenuPermissionVO(false, false, false, false));
        mvc.perform(get(PATH + "/calendar").param("from", "2026-11-29").param("to", "2027-01-02"))
                .andExpect(status().isOk());
        verify(workdays).listCalendarDays(9L, "2026-11-29", "2027-01-02");
        user.setTenantId(null);
        mvc.perform(get(PATH + "/calendar").param("from", "2026-11-29").param("to", "2027-01-02"))
                .andExpect(status().isUnauthorized());
    }

    private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
        return request.contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private void allow(MenuPermissionVO permission) throws Exception {
        MenuTreeNodeVO leaf = new MenuTreeNodeVO();
        leaf.setPath("/co/master/workday");
        leaf.setPermissions(permission);
        MenuTreeNodeVO module = new MenuTreeNodeVO();
        module.setPath("/co");
        module.setChildren(Collections.singletonList(leaf));
        MyMenuResponseVO response = new MyMenuResponseVO();
        response.setMenus(Collections.singletonList(module));
        when(menus.getMyMenuTree(eq(9L), eq("test-login"), eq(7L), any())).thenReturn(response);
    }
}
