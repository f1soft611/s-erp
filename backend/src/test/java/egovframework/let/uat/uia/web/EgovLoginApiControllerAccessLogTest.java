package egovframework.let.uat.uia.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.HashMap;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.ui.ExtendedModelMap;

import egovframework.com.cmm.EgovMessageSource;
import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.jwt.EgovJwtTokenUtil;
import egovframework.let.system.history.access.domain.model.SystemAccessLogVO;
import egovframework.let.system.history.access.domain.repository.SystemAccessLogDAO;
import egovframework.let.system.history.access.service.SystemAccessLogService;
import egovframework.let.system.history.access.service.impl.SystemAccessLogServiceImpl;
import egovframework.let.uat.uia.service.EgovLoginService;

/** 로그인·로그아웃 접속 이력 기록 검증. 응답은 기록 여부와 무관하게 기존과 같아야 한다. */
class EgovLoginApiControllerAccessLogTest {

    private EgovLoginApiController controller;
    private EgovLoginService loginService;
    private EgovJwtTokenUtil jwtTokenUtil;
    private EgovMessageSource messageSource;
    private SystemAccessLogService accessLogService;
    private MockHttpServletRequest request;

    @BeforeEach
    void setUp() {
        controller = new EgovLoginApiController();
        loginService = mock(EgovLoginService.class);
        jwtTokenUtil = mock(EgovJwtTokenUtil.class);
        messageSource = mock(EgovMessageSource.class);
        accessLogService = mock(SystemAccessLogService.class);
        when(messageSource.getMessage("fail.common.login")).thenReturn("fail-msg");
        when(jwtTokenUtil.generateToken(any(LoginVO.class))).thenReturn("tok");
        when(jwtTokenUtil.generateRefreshToken(any(LoginVO.class))).thenReturn("ref");
        ReflectionTestUtils.setField(controller, "loginService", loginService);
        ReflectionTestUtils.setField(controller, "jwtTokenUtil", jwtTokenUtil);
        ReflectionTestUtils.setField(controller, "egovMessageSource", messageSource);
        ReflectionTestUtils.setField(controller, "systemAccessLogService", accessLogService);
        request = new MockHttpServletRequest();
        request.setRemoteAddr("10.0.0.9");
        request.addHeader("User-Agent", "JUnit-UA");
    }

    private static LoginVO success() {
        LoginVO vo = new LoginVO();
        vo.setTenantId(7L);
        vo.setId("kim");
        vo.setName("홍길동");
        return vo;
    }

    private static LoginVO requestVO(String id) {
        LoginVO vo = new LoginVO();
        vo.setId(id);
        vo.setPassword("Secret-pw-1!");
        vo.setTenantCode("T1");
        return vo;
    }

    /** 서비스가 요청 loginVO 에 tenantId 를 채우는 동작을 흉내 낸다. */
    private void stubService(final Long tenantIdToSet, final LoginVO result) throws Exception {
        when(loginService.actionLogin(any(LoginVO.class))).thenAnswer(inv -> {
            LoginVO req = inv.getArgument(0);
            req.setTenantId(tenantIdToSet);
            return result;
        });
    }

    private SystemAccessLogVO captured() {
        ArgumentCaptor<SystemAccessLogVO> c = ArgumentCaptor.forClass(SystemAccessLogVO.class);
        verify(accessLogService).record(c.capture());
        return c.getValue();
    }

    private void assertLoginOk(SystemAccessLogVO vo) {
        assertThat(vo.getEventCd()).isEqualTo("LOGIN_OK");
        assertThat(vo.getTenantId()).isEqualTo(7L);
        assertThat(vo.getLoginCode()).isEqualTo("kim");
        assertThat(vo.getUserNm()).isEqualTo("홍길동");
        assertThat(vo.getIp()).isEqualTo("10.0.0.9");
        assertThat(vo.getUserAgent()).isEqualTo("JUnit-UA");
        assertThat(vo.getFailReason()).isNull();
    }

    @Test
    void loginSuccessRecordsLoginOk() throws Exception {
        stubService(7L, success());
        HashMap<String, Object> res = controller.actionLogin(requestVO("kim"), request);
        assertThat(res.get("resultCode")).isEqualTo("200");
        assertLoginOk(captured());
    }

    @Test
    void loginSuccessJwtRecordsLoginOk() throws Exception {
        stubService(7L, success());
        HashMap<String, Object> res = controller.actionLoginJWT(requestVO("kim"), request, new ExtendedModelMap());
        assertThat(res.get("resultCode")).isEqualTo("200");
        assertThat(res.get("jToken")).isEqualTo("tok");
        assertLoginOk(captured());
    }

    @Test
    void loginSuccessAdminJwtRecordsLoginOk() throws Exception {
        stubService(7L, success());
        HashMap<String, Object> res = controller.actionLoginAdminJWT(requestVO("kim"), request);
        assertThat(res.get("resultCode")).isEqualTo("200");
        assertThat(res.get("refreshToken")).isEqualTo("ref");
        assertLoginOk(captured());
    }

    @Test
    void xForwardedForFirstValueIsUsedForIp() throws Exception {
        request.addHeader("X-Forwarded-For", " 203.0.113.5 , 10.1.1.1");
        stubService(7L, success());
        controller.actionLogin(requestVO("kim"), request);
        assertThat(captured().getIp()).isEqualTo("203.0.113.5");
    }

    @Test
    void loginFailureRecordsInvalidCredentials() throws Exception {
        stubService(7L, null);
        HashMap<String, Object> res = controller.actionLogin(requestVO("kim"), request);
        assertThat(res.get("resultCode")).isEqualTo("300");
        assertThat(res.get("resultMessage")).isEqualTo("fail-msg");
        SystemAccessLogVO vo = captured();
        assertThat(vo.getEventCd()).isEqualTo("LOGIN_FAIL");
        assertThat(vo.getTenantId()).isEqualTo(7L);
        assertThat(vo.getLoginCode()).isEqualTo("kim");
        assertThat(vo.getFailReason()).isEqualTo("INVALID_CREDENTIALS");
    }

    @Test
    void lockedAccountRecordsAccountLocked() throws Exception {
        LoginVO locked = new LoginVO();
        locked.setAccountLocked(true);
        stubService(7L, locked);
        HashMap<String, Object> res = controller.actionLoginJWT(requestVO("kim"), request, new ExtendedModelMap());
        assertThat(res.get("resultCode")).isEqualTo("300");
        assertThat(captured().getFailReason()).isEqualTo("ACCOUNT_LOCKED");
    }

    @Test
    void unknownTenantFailureRecordsNothing() throws Exception {
        stubService(null, null);
        HashMap<String, Object> res = controller.actionLoginAdminJWT(requestVO("kim"), request);
        assertThat(res.get("resultCode")).isEqualTo("300");
        verify(accessLogService, never()).record(any(SystemAccessLogVO.class));
    }

    @Test
    void tenantCodeResolvedFailureRecordsLoginFail() throws Exception {
        // requestVO 는 tenantCode 만 보내고, 서비스가 tenantId 를 채우는 경로다.
        stubService(7L, null);
        assertThat(requestVO("kim").getTenantId()).isNull();
        controller.actionLoginAdminJWT(requestVO("kim"), request);
        SystemAccessLogVO vo = captured();
        assertThat(vo.getEventCd()).isEqualTo("LOGIN_FAIL");
        assertThat(vo.getTenantId()).isEqualTo(7L);
    }

    @Test
    void clientSuppliedTenantIdFailureRecordsNothing() throws Exception {
        stubService(99L, null);
        LoginVO forged = requestVO("kim");
        forged.setTenantId(99L);
        assertThat(controller.actionLogin(forged, request).get("resultCode")).isEqualTo("300");
        LoginVO forgedJwt = requestVO("kim");
        forgedJwt.setTenantId(99L);
        assertThat(controller.actionLoginJWT(forgedJwt, request, new ExtendedModelMap()).get("resultCode"))
                .isEqualTo("300");
        LoginVO forgedAdmin = requestVO("kim");
        forgedAdmin.setTenantId(99L);
        assertThat(controller.actionLoginAdminJWT(forgedAdmin, request).get("resultCode")).isEqualTo("300");
        verify(accessLogService, never()).record(any(SystemAccessLogVO.class));
    }

    @Test
    void loginResponseUnchangedWhenRecordingThrows() throws Exception {
        doThrow(new RuntimeException("db down")).when(accessLogService).record(any(SystemAccessLogVO.class));
        stubService(7L, success());
        HashMap<String, Object> ok = controller.actionLoginJWT(requestVO("kim"), request, new ExtendedModelMap());
        assertThat(ok.get("resultCode")).isEqualTo("200");
        assertThat(ok.get("resultMessage")).isEqualTo("성공 !!!");
        assertThat(ok.get("jToken")).isEqualTo("tok");
        assertThat(ok.get("refreshToken")).isEqualTo("ref");

        stubService(7L, null);
        HashMap<String, Object> fail = controller.actionLogin(requestVO("kim"), request);
        assertThat(fail.get("resultCode")).isEqualTo("300");
        assertThat(fail.get("resultMessage")).isEqualTo("fail-msg");

        // 로그아웃도 기록 예외가 응답을 바꾸지 않는다.
        ResultVO out = controller.actionLogoutJSON(null, request, new MockHttpServletResponse(), success());
        assertThat(out.getResultCode()).isEqualTo(ResponseCode.SUCCESS.getCode());
    }

    @Test
    void failureStoresNoPasswordAndTruncatesLoginCode() throws Exception {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 150; i++) {
            sb.append('a');
        }
        String longCode = sb.toString();
        stubService(7L, null);

        // 컨트롤러는 입력 로그인 코드를 그대로 넘기고 VO 어디에도 비밀번호가 없다.
        controller.actionLogin(requestVO(longCode), request);
        SystemAccessLogVO vo = captured();
        assertThat(vo.getLoginCode()).isEqualTo(longCode);
        assertThat(dump(vo)).doesNotContain("Secret-pw-1!");

        // 실제 서비스 구현을 통과시키면 100자로 잘려 DAO 에 들어간다.
        SystemAccessLogDAO dao = mock(SystemAccessLogDAO.class);
        SystemAccessLogServiceImpl real = new SystemAccessLogServiceImpl();
        ReflectionTestUtils.setField(real, "systemAccessLogDAO", dao);
        ReflectionTestUtils.setField(controller, "systemAccessLogService", real);
        controller.actionLogin(requestVO(longCode), request);
        ArgumentCaptor<SystemAccessLogVO> c = ArgumentCaptor.forClass(SystemAccessLogVO.class);
        verify(dao).insert(c.capture());
        assertThat(c.getValue().getLoginCode()).hasSize(100);
        assertThat(dump(c.getValue())).doesNotContain("Secret-pw-1!");
    }

    private static String dump(SystemAccessLogVO vo) {
        return vo.getEventCd() + "|" + vo.getLoginCode() + "|" + vo.getUserNm() + "|" + vo.getFailReason() + "|"
                + vo.getIp() + "|" + vo.getUserAgent() + "|" + vo.getMenuCode() + "|" + vo.getMenuNm() + "|"
                + vo.getMenuUrl() + "|" + vo.getTenantId() + "|" + vo.getLoginAccountId();
    }

    @Test
    void logoutRecordsLogoutForAuthenticatedUser() throws Exception {
        ResultVO out = controller.actionLogoutJSON(null, request, new MockHttpServletResponse(), success());
        assertThat(out.getResultCode()).isEqualTo(ResponseCode.SUCCESS.getCode());
        SystemAccessLogVO vo = captured();
        assertThat(vo.getEventCd()).isEqualTo("LOGOUT");
        assertThat(vo.getTenantId()).isEqualTo(7L);
        assertThat(vo.getLoginCode()).isEqualTo("kim");
        assertThat(vo.getUserNm()).isEqualTo("홍길동");
        assertThat(vo.getIp()).isEqualTo("10.0.0.9");
        assertThat(vo.getUserAgent()).isEqualTo("JUnit-UA");
    }

    @Test
    void logoutWithoutPrincipalStillSucceedsAndRecordsNothing() throws Exception {
        ResultVO out = controller.actionLogoutJSON(null, request, new MockHttpServletResponse(), null);
        assertThat(out.getResultCode()).isEqualTo(ResponseCode.SUCCESS.getCode());
        LoginVO noTenant = new LoginVO();
        noTenant.setId("x");
        controller.actionLogoutJSON(null, request, new MockHttpServletResponse(), noTenant);
        verify(accessLogService, never()).record(any(SystemAccessLogVO.class));
    }

    @Test
    void missingServiceWarnsOnceAndDoesNotBreakLoginOrLogout() throws Exception {
        ReflectionTestUtils.setField(controller, "systemAccessLogService", null);
        java.util.concurrent.atomic.AtomicBoolean warned = (java.util.concurrent.atomic.AtomicBoolean) ReflectionTestUtils.getField(controller, "missingServiceWarned");
        assertThat(warned.get()).isFalse();

        stubService(7L, success());
        assertThat(controller.actionLogin(requestVO("kim"), request).get("resultCode")).isEqualTo("200");
        assertThat(warned.get()).isTrue();
        stubService(7L, null);
        assertThat(controller.actionLoginAdminJWT(requestVO("kim"), request).get("resultCode")).isEqualTo("300");
        assertThat(controller.actionLogoutJSON(null, request, new MockHttpServletResponse(), success())
                .getResultCode()).isEqualTo(ResponseCode.SUCCESS.getCode());

        // 서비스가 다시 있으면 기록은 정상 동작한다.
        ReflectionTestUtils.setField(controller, "systemAccessLogService", accessLogService);
        controller.actionLogoutJSON(null, request, new MockHttpServletResponse(), success());
        assertThat(captured().getEventCd()).isEqualTo("LOGOUT");
    }
}
