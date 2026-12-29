package egovframework.com.jwt;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.IOException;

import javax.servlet.FilterChain;
import javax.servlet.ServletException;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;

import egovframework.com.cmm.LoginVO;
import egovframework.let.system.tenants.routing.TenantDbContext;
import egovframework.let.system.tenants.routing.TenantDbRoutes;

class JwtAuthenticationFilterRoutingTest {

    private final EgovJwtTokenUtil tokens = mock(EgovJwtTokenUtil.class);
    private final TenantDbRoutes routes = mock(TenantDbRoutes.class);
    private final JwtAuthenticationFilter filter = new JwtAuthenticationFilter();
    private final MockHttpServletResponse response = new MockHttpServletResponse();
    private String selected = "never-called";
    private boolean authenticated;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(filter, "jwtTokenUtil", tokens);
        ReflectionTestUtils.setField(filter, "tenantDbRoutes", routes);
        user(7L);
        when(routes.byTenantId(7L)).thenReturn(TenantDbRoutes.Route.tenant(7L, "serp_t1111111111"));
    }

    @AfterEach
    void clear() {
        SecurityContextHolder.clearContext();
    }

    private void user(Long tenantId) {
        LoginVO user = new LoginVO();
        user.setId("admin");
        user.setRoleCode("ADMIN");
        user.setTenantId(tenantId);
        when(tokens.getLoginVOFromToken("token")).thenReturn(user);
    }

    private void call(String path) throws ServletException, IOException {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", path);
        request.addHeader("Authorization", "token");
        FilterChain chain = (req, res) -> {
            selected = TenantDbContext.current();
            authenticated = SecurityContextHolder.getContext().getAuthentication() != null;
        };
        filter.doFilterInternal(request, response, chain);
    }

    @Test
    void selectsTheTenantDatabaseOnlyForTheRequest() throws Exception {
        call("/api/v1/hr/employees");

        assertThat(selected).isEqualTo("serp_t1111111111");
        assertThat(authenticated).isTrue();
        assertThat(TenantDbContext.current()).isNull();
    }

    @Test
    void clearsTheChoiceWhenTheRequestFails() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/x");
        request.addHeader("Authorization", "token");

        org.assertj.core.api.Assertions.catchThrowable(() -> filter.doFilterInternal(request, response, (req, res) -> {
            throw new ServletException("boom");
        }));

        assertThat(TenantDbContext.current()).isNull();
    }

    @Test
    void aBlockedTenantIsNotAuthenticated() throws Exception {
        when(routes.byTenantId(7L)).thenReturn(TenantDbRoutes.Route.blocked(7L));

        call("/api/v1/x");

        assertThat(authenticated).isFalse();
        assertThat(selected).isNull();
    }

    @Test
    void aTokenWithoutATenantIsNotAuthenticated() throws Exception {
        user(null);

        call("/api/v1/x");

        assertThat(authenticated).isFalse();
    }

    @Test
    void failsClosedWhenTheRegistryCannotBeRead() throws Exception {
        when(routes.byTenantId(7L)).thenThrow(new IllegalStateException("down"));

        call("/api/v1/x");

        assertThat(response.getStatus()).isEqualTo(503);
        assertThat(selected).isEqualTo("never-called");
    }

    @Test
    void publicAndAuthPathsIgnoreTheTokenTenant() throws Exception {
        for (String path : new String[] {"/api/public/shares/abc", "/auth/login-jwt", "/auth/refresh"}) {
            call(path);
            assertThat(selected).as(path).isNull();
        }
        verify(routes, never()).byTenantId(anyLong());

        call("/auth/logout");
        assertThat(selected).isEqualTo("serp_t1111111111");
    }
}
