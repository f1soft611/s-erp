package egovframework.let.uat.uia.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.HashMap;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.util.ReflectionTestUtils;

import egovframework.com.cmm.EgovMessageSource;
import egovframework.com.cmm.LoginVO;
import egovframework.com.jwt.EgovJwtTokenUtil;
import egovframework.let.system.tenants.routing.TenantDbContext;
import egovframework.let.system.tenants.routing.TenantDbRoutes;
import egovframework.let.uat.uia.service.EgovLoginService;

class EgovLoginTenantRoutingTest {

    private final EgovLoginService loginService = mock(EgovLoginService.class);
    private final EgovJwtTokenUtil tokens = mock(EgovJwtTokenUtil.class);
    private final TenantDbRoutes routes = mock(TenantDbRoutes.class);
    private final EgovLoginApiController controller = new EgovLoginApiController();
    private String selected = "never-called";
    private Long tenantIdSeen = -1L;

    @BeforeEach
    void setUp() throws Exception {
        ReflectionTestUtils.setField(controller, "loginService", loginService);
        ReflectionTestUtils.setField(controller, "jwtTokenUtil", tokens);
        ReflectionTestUtils.setField(controller, "egovMessageSource", mock(EgovMessageSource.class));
        ReflectionTestUtils.setField(controller, "tenantDbRoutes", routes);
        when(loginService.actionLogin(any(LoginVO.class))).thenAnswer(call -> {
            selected = TenantDbContext.current();
            tenantIdSeen = call.<LoginVO>getArgument(0).getTenantId();
            return new LoginVO();
        });
    }

    private static LoginVO request(String tenantCode, Long tenantId) {
        LoginVO vo = new LoginVO();
        vo.setId("admin");
        vo.setTenantCode(tenantCode);
        vo.setTenantId(tenantId);
        return vo;
    }

    @Test
    void allThreeLoginsUseTheRegisteredDatabaseAndIgnoreTheClientTenantId() throws Exception {
        when(routes.byTenantCode("T1111111111")).thenReturn(TenantDbRoutes.Route.tenant(7L, "serp_t1111111111"));

        controller.actionLogin(request(" T1111111111 ", 1L), new MockHttpServletRequest());
        assertThat(selected).isEqualTo("serp_t1111111111");
        assertThat(tenantIdSeen).isNull();

        selected = "never-called";
        controller.actionLoginJWT(request("T1111111111", 1L), new MockHttpServletRequest(), null);
        assertThat(selected).isEqualTo("serp_t1111111111");

        selected = "never-called";
        controller.actionLoginAdminJWT(request("T1111111111", 1L), new MockHttpServletRequest());
        assertThat(selected).isEqualTo("serp_t1111111111");
        assertThat(TenantDbContext.current()).isNull();
    }

    @Test
    void anUnregisteredCodeStaysCentralAndStillIgnoresTheClientTenantId() throws Exception {
        controller.actionLoginJWT(request("OLD", 7L), new MockHttpServletRequest(), null);

        assertThat(selected).isNull();
        assertThat(tenantIdSeen).isNull();
    }

    @Test
    void aBlockedTenantGetsAnOrdinaryFailureWithoutTouchingAnyAccount() throws Exception {
        when(routes.byTenantCode("T1111111111")).thenReturn(TenantDbRoutes.Route.blocked(7L));

        Map<String, Object> result = controller.actionLoginJWT(request("T1111111111", null),
                new MockHttpServletRequest(), null);

        assertThat(result.get("resultCode")).isEqualTo("300");
        verify(loginService, never()).actionLogin(any(LoginVO.class));
    }

    private Map<String, Object> refresh(TenantDbRoutes.Route route) throws Exception {
        LoginVO user = new LoginVO();
        user.setId("admin");
        user.setTenantId(7L);
        when(tokens.isValidRefreshToken("refresh")).thenReturn(true);
        when(tokens.getLoginVOFromToken("refresh")).thenReturn(user);
        when(routes.refresh(7L)).thenReturn(route);
        when(loginService.isLoginable(7L, "admin")).thenAnswer(call -> {
            selected = TenantDbContext.current();
            return true;
        });
        HashMap<String, String> body = new HashMap<>();
        body.put("refreshToken", "refresh");
        return controller.refreshToken(body);
    }

    @Test
    void refreshUsesTheTenantOfTheToken() throws Exception {
        assertThat(refresh(TenantDbRoutes.Route.tenant(7L, "serp_t1111111111")).get("resultCode")).isEqualTo("200");
        assertThat(selected).isEqualTo("serp_t1111111111");
        assertThat(TenantDbContext.current()).isNull();
    }

    @Test
    void refreshIsRefusedForABlockedTenant() throws Exception {
        assertThat(refresh(TenantDbRoutes.Route.blocked(7L)).get("resultCode")).isEqualTo("401");
        verify(loginService, never()).isLoginable(7L, "admin");
    }
}
