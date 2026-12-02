package egovframework.let.system.accounts.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.system.accounts.service.AccountService;

@ExtendWith(MockitoExtension.class)
class AccountApiControllerProtectionTest {

    @Mock
    private AccountService accountService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() throws Exception {
        mockMvc = MockMvcBuilders.standaloneSetup(new AccountApiController(new ResultVoHelper(), accountService,
                egovframework.let.system.protection.MenuGrantTestSupport.guardGrantingAllExceptRole("TENANT_USER", "/settings/system/roles", "/settings/system/menus", "/settings/system/accounts")))
                .setCustomArgumentResolvers(new PrincipalResolver()).build();
    }

    @Test
    void updateRolesProtectionViolationIsHttp403() throws Exception {
        when(accountService.updateRoles(eq(1L), any(), eq(55L), anyList(), anyBoolean())).thenThrow(
                new ResponseStatusException(HttpStatus.FORBIDDEN, "플랫폼 관리자 역할은 변경할 수 없습니다."));

        for (String role : new String[] { "PLATFORM_ADMIN", "ADMIN" }) {
            LoginVO user = new LoginVO();
            user.setTenantId(1L);
            user.setId("u1");
            user.setRoleCode(role);
            user.setUniqId("9");
            mockMvc.perform(put("/api/v1/system/accounts/55/roles")
                    .principal(new UsernamePasswordAuthenticationToken(user, null, Collections.emptyList()))
                    .contentType(MediaType.APPLICATION_JSON).content("{\"roleIds\":[1]}"))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void platformAdminFlagComesFromTheAuthenticatedUser() throws Exception {
        when(accountService.resetPassword(eq(1L), any(), eq(55L), anyBoolean())).thenReturn(null);
        when(accountService.listAccounts(eq(1L), any(), any(), anyBoolean())).thenReturn(Collections.emptyList());

        mockMvc.perform(post("/api/v1/system/accounts/55/password-reset")
                .principal(token("PLATFORM_ADMIN"))).andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/system/accounts/55/password-reset")
                .principal(token("ADMIN"))).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/system/accounts").principal(token("ADMIN")).param("platformAdmin", "true"))
                .andExpect(status().isOk());

        verify(accountService).resetPassword(eq(1L), any(), eq(55L), eq(true));
        verify(accountService).resetPassword(eq(1L), any(), eq(55L), eq(false));
        verify(accountService).listAccounts(eq(1L), any(), any(), eq(false));
    }

    @Test
    void nonPlatformNeedsAccountsMenuPermissionPerAction() throws Exception {
        MockMvc readOnly = MockMvcBuilders.standaloneSetup(new AccountApiController(new ResultVoHelper(), accountService,
                egovframework.let.system.protection.MenuGrantTestSupport.guard(true, false, false, false,
                        "/settings/system/accounts")))
                .setCustomArgumentResolvers(new PrincipalResolver()).build();
        when(accountService.listAccounts(eq(1L), any(), any(), anyBoolean())).thenReturn(Collections.emptyList());

        readOnly.perform(get("/api/v1/system/accounts").principal(token("TENANT_USER"))).andExpect(status().isOk());
        readOnly.perform(put("/api/v1/system/accounts/55/status").principal(token("TENANT_USER"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"useAt\":\"N\"}"))
                .andExpect(status().isForbidden());
        readOnly.perform(post("/api/v1/system/accounts/55/password-reset").principal(token("TENANT_USER")))
                .andExpect(status().isForbidden());
        verify(accountService, org.mockito.Mockito.never()).resetPassword(any(), any(), any(), anyBoolean());
    }

    private static UsernamePasswordAuthenticationToken token(String role) {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setId("u1");
        user.setRoleCode(role);
        user.setUniqId("9");
        return new UsernamePasswordAuthenticationToken(user, null, Collections.emptyList());
    }

    private static class PrincipalResolver implements HandlerMethodArgumentResolver {
        @Override
        public boolean supportsParameter(MethodParameter parameter) {
            return parameter.hasParameterAnnotation(AuthenticationPrincipal.class);
        }

        @Override
        public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer container,
                NativeWebRequest webRequest, org.springframework.web.bind.support.WebDataBinderFactory binderFactory) {
            return ((UsernamePasswordAuthenticationToken) webRequest.getUserPrincipal()).getPrincipal();
        }
    }
}
