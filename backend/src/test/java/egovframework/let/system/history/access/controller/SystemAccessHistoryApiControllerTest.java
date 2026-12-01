package egovframework.let.system.history.access.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.Collections;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.system.history.access.domain.model.SystemAccessLogRowVO;
import egovframework.let.system.history.access.domain.model.SystemAccessLogSearchVO;
import egovframework.let.system.history.access.service.SystemAccessLogService;
import egovframework.let.system.history.access.service.SystemAccessLogService.AccessLogPage;
import egovframework.let.system.history.service.SystemHistoryAccessGuard;

class SystemAccessHistoryApiControllerTest {

    private final SystemHistoryAccessGuard guard = mock(SystemHistoryAccessGuard.class);
    private final SystemAccessLogService service = mock(SystemAccessLogService.class);
    private final SystemAccessHistoryApiController controller =
            new SystemAccessHistoryApiController(new ResultVoHelper(), guard, service);

    private LoginVO user(String roleCode) {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setId("u1");
        user.setRoleCode(roleCode);
        return user;
    }

    private SystemAccessLogSearchVO searched() throws Exception {
        ArgumentCaptor<SystemAccessLogSearchVO> captor = ArgumentCaptor.forClass(SystemAccessLogSearchVO.class);
        verify(service).search(captor.capture());
        return captor.getValue();
    }

    private void stubPage() throws Exception {
        when(service.search(any(SystemAccessLogSearchVO.class)))
                .thenReturn(new AccessLogPage(Collections.<SystemAccessLogRowVO>emptyList(), 0L));
    }

    private void assertBadRequest(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void tenantIsAlwaysTheLoggedInUsersTenantForEveryRole() throws Exception {
        for (String role : new String[] { "TENANT_ADMIN", "PLATFORM_ADMIN", null }) {
            org.mockito.Mockito.reset(service);
            stubPage();
            ResultVO result = controller.list("2026-11-01", "2026-11-07", null, null, null, null, user(role));
            assertThat(searched().getTenantId()).as(String.valueOf(role)).isEqualTo(1L);
            assertThat(result.getResult()).containsKeys("resultList", "resultCnt");
        }
        verify(guard, org.mockito.Mockito.times(3)).requireRead(any(LoginVO.class));
    }

    @Test
    void clientSentTenantIdQueryParamIsIgnoredForEveryRole() throws Exception {
        for (String role : new String[] { "TENANT_ADMIN", "PLATFORM_ADMIN" }) {
            org.mockito.Mockito.reset(service);
            stubPage();
            final LoginVO principal = user(role);
            org.springframework.test.web.servlet.MockMvc mvc =
                    org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup(controller)
                            .setCustomArgumentResolvers(new org.springframework.web.method.support.HandlerMethodArgumentResolver() {
                                @Override
                                public boolean supportsParameter(org.springframework.core.MethodParameter p) {
                                    return LoginVO.class.equals(p.getParameterType());
                                }

                                @Override
                                public Object resolveArgument(org.springframework.core.MethodParameter p,
                                        org.springframework.web.method.support.ModelAndViewContainer c,
                                        org.springframework.web.context.request.NativeWebRequest r,
                                        org.springframework.web.bind.support.WebDataBinderFactory f) {
                                    return principal;
                                }
                            }).build();
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                    .get("/api/v1/system/history/access")
                    .param("from", "2026-11-01").param("to", "2026-11-07").param("tenantId", "999"))
                    .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk());
            assertThat(searched().getTenantId()).as(role).isEqualTo(1L);
        }
    }

    @Test
    void passesParsedParametersAndDefaults() throws Exception {
        stubPage();
        controller.list("2026-11-01", "2026-11-07", "MENU_OPEN", "  kim ", null, null, user("TENANT_ADMIN"));
        SystemAccessLogSearchVO vo = searched();
        assertThat(vo.getFrom()).isEqualTo(LocalDate.of(2026, 11, 1));
        assertThat(vo.getTo()).isEqualTo(LocalDate.of(2026, 11, 7));
        assertThat(vo.getEventCd()).isEqualTo("MENU_OPEN");
        assertThat(vo.getKeyword()).isEqualTo("kim");
        assertThat(vo.getPage()).isEqualTo(1);
        assertThat(vo.getSize()).isEqualTo(20);
    }

    @Test
    void rejectsRangeOver31Days() throws Exception {
        assertBadRequest(() -> controller.list("2026-11-01", "2026-12-02", null, null, null, null, user("X")));
        verify(service, never()).search(any(SystemAccessLogSearchVO.class));
        // 31일(양끝 포함)은 허용
        stubPage();
        controller.list("2026-11-01", "2026-12-01", null, null, null, null, user("X"));
    }

    @Test
    void rejectsReversedRange() {
        assertBadRequest(() -> controller.list("2026-11-10", "2026-11-09", null, null, null, null, user("X")));
    }

    @Test
    void rejectsMissingOrMalformedDates() {
        assertBadRequest(() -> controller.list(null, "2026-11-09", null, null, null, null, user("X")));
        assertBadRequest(() -> controller.list("2026-11-01", "", null, null, null, null, user("X")));
        assertBadRequest(() -> controller.list("2026/11/01", "2026-11-09", null, null, null, null, user("X")));
    }

    @Test
    void rejectsUnknownEventCd() {
        assertBadRequest(() -> controller.list("2026-11-01", "2026-11-07", "LOGIN", null, null, null, user("X")));
    }

    @Test
    void rejectsKeywordOver50Chars() throws Exception {
        char[] chars = new char[51];
        java.util.Arrays.fill(chars, 'a');
        assertBadRequest(() -> controller.list("2026-11-01", "2026-11-07", null, new String(chars), null, null, user("X")));
    }

    @Test
    void capsSizeAt100AndClampsPage() throws Exception {
        stubPage();
        controller.list("2026-11-01", "2026-11-07", null, null, 0, 500, user("X"));
        SystemAccessLogSearchVO vo = searched();
        assertThat(vo.getSize()).isEqualTo(100);
        assertThat(vo.getPage()).isEqualTo(1);
    }

    @Test
    void hugePageIsCappedAt100000() throws Exception {
        stubPage();
        controller.list("2026-11-01", "2026-11-07", null, null, Integer.MAX_VALUE, 100, user("X"));
        assertThat(searched().getPage()).isEqualTo(100000);
    }

    @Test
    void propagatesGuardRejectionWithoutQuerying() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(guard).requireRead(any(LoginVO.class));
        assertThatThrownBy(() -> controller.list("2026-11-01", "2026-11-07", null, null, null, null, user("X")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
        verify(service, never()).search(any(SystemAccessLogSearchVO.class));
    }
}
