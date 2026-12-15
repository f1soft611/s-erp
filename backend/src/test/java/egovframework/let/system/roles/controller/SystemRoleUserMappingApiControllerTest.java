package egovframework.let.system.roles.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Arrays;
import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import egovframework.com.cmm.LoginVO;
import egovframework.let.system.roles.domain.model.SystemRoleUserAssignRequestVO;
import egovframework.let.system.roles.domain.model.SystemRoleUserMapListVO;
import egovframework.let.system.roles.domain.model.SystemRoleUserVO;
import egovframework.let.system.roles.service.SystemRoleService;

@ExtendWith(MockitoExtension.class)
class SystemRoleUserMappingApiControllerTest {

    @Mock
    private SystemRoleService systemRoleService;

    private MockMvc mockMvc;
    private UsernamePasswordAuthenticationToken adminAuthentication;
    private UsernamePasswordAuthenticationToken userAuthentication;

    @BeforeEach
    void setUp() throws Exception {
        SystemRoleApiController controller = new SystemRoleApiController(new egovframework.com.cmm.util.ResultVoHelper(), systemRoleService,
                egovframework.let.system.protection.MenuGrantTestSupport.guardGrantingAllExceptRole("TENANT_USER", "/settings/system/roles", "/settings/system/menus", "/settings/system/accounts"));
        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setCustomArgumentResolvers(new AuthenticationPrincipalResolver())
                .build();

        adminAuthentication = authenticationFor("PLATFORM_ADMIN");
        userAuthentication = authenticationFor("TENANT_USER");
    }

    @Test
    void listRoleUsersReturnsAssignedAndUnassignedForAdmin() throws Exception {
        SystemRoleUserVO assigned = new SystemRoleUserVO();
        assigned.setLoginId(101L);
        assigned.setUserNm("관리자");
        assigned.setDepartmentNm("운영팀");
        assigned.setAssigned(true);

        SystemRoleUserVO unassigned = new SystemRoleUserVO();
        unassigned.setLoginId(202L);
        unassigned.setUserNm("홍길동");
        unassigned.setDepartmentNm("영업팀");
        unassigned.setAssigned(false);

        SystemRoleUserMapListVO mapList = new SystemRoleUserMapListVO(
                Arrays.asList(assigned),
                Arrays.asList(unassigned));

        when(systemRoleService.listRoleUsers(1L, 2L, true)).thenReturn(mapList);

        mockMvc.perform(get("/api/v1/system/roles/2/users")
                .principal(adminAuthentication))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.assignedUsers[0].loginId").value(101))
                .andExpect(jsonPath("$.result.assignedUsers[0].assigned").value(true))
                .andExpect(jsonPath("$.result.unassignedUsers[0].loginId").value(202))
                .andExpect(jsonPath("$.result.unassignedUsers[0].assigned").value(false));
    }

    @Test
    void assignUserToRoleAcceptsLoginIdAndPersistsMapping() throws Exception {
        SystemRoleUserVO mappedUser = new SystemRoleUserVO();
        mappedUser.setLoginId(101L);
        mappedUser.setUserNm("관리자");
        mappedUser.setAssigned(true);

        when(systemRoleService.assignUserToRole(eq(1L), eq(2L), any(SystemRoleUserAssignRequestVO.class), eq(true)))
                .thenReturn(mappedUser);

        mockMvc.perform(post("/api/v1/system/roles/2/users")
                .principal(adminAuthentication)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"loginId\":101}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.loginId").value(101))
                .andExpect(jsonPath("$.result.item.assigned").value(true));
    }

    @Test
    void assignUserToRoleReturnsFriendlyMessageWhenMappingFails() throws Exception {
        when(systemRoleService.assignUserToRole(eq(1L), eq(2L), any(SystemRoleUserAssignRequestVO.class), eq(true)))
                .thenThrow(new RuntimeException("권한 사용자 매핑 저장 중 오류가 발생했습니다."));

        mockMvc.perform(post("/api/v1/system/roles/2/users")
                .principal(adminAuthentication)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"loginId\":101}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultCode").value(900))
                .andExpect(jsonPath("$.result.message").value("권한 사용자 매핑 저장 중 오류가 발생했습니다."));
    }

    @Test
    void removeUserFromRoleRejectsNonAdmin() throws Exception {
        mockMvc.perform(delete("/api/v1/system/roles/2/users/101")
                .principal(userAuthentication))
                .andExpect(status().isForbidden());
    }

    @Test
    void removeUserFromRoleReturnsSuccessForAdmin() throws Exception {
        when(systemRoleService.removeUserFromRole(1L, 2L, 101L, true)).thenReturn(true);

        mockMvc.perform(delete("/api/v1/system/roles/2/users/101")
                .principal(adminAuthentication))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.message").value("권한 사용자 매핑이 삭제되었습니다."));
    }

    private static org.springframework.web.server.ResponseStatusException forbidden() {
        return new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.FORBIDDEN, "플랫폼 관리자 역할은 변경할 수 없습니다.");
    }

    @Test
    void protectionViolationsAreMappedToHttp403() throws Exception {
        when(systemRoleService.createRole(eq(1L), any(), anyBoolean())).thenThrow(forbidden());
        when(systemRoleService.updateRole(eq(1L), eq(2L), any(), anyBoolean())).thenThrow(forbidden());
        when(systemRoleService.assignUserToRole(eq(1L), eq(2L), any(SystemRoleUserAssignRequestVO.class), eq(true)))
                .thenThrow(forbidden());
        when(systemRoleService.removeUserFromRole(1L, 2L, 101L, true)).thenThrow(forbidden());

        mockMvc.perform(post("/api/v1/system/roles").principal(adminAuthentication)
                .contentType(MediaType.APPLICATION_JSON).content("{\"roleCode\":\"platform_admin\",\"roleNm\":\"x\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/v1/system/roles/2")
                .principal(adminAuthentication).contentType(MediaType.APPLICATION_JSON)
                .content("{\"roleNm\":\"x\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/system/roles/2/users").principal(adminAuthentication)
                .contentType(MediaType.APPLICATION_JSON).content("{\"loginId\":101}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/v1/system/roles/2/users/101").principal(adminAuthentication))
                .andExpect(status().isForbidden());
    }

    @Test
    void menuPermissionsOfProtectedRoleAreMappedToHttp403() throws Exception {
        org.mockito.Mockito.doThrow(forbidden()).when(systemRoleService).requireMenuPermissionsEditable(1L, 2L, true);

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .put("/api/v1/system/roles/2/menu-permissions")
                .principal(adminAuthentication).contentType(MediaType.APPLICATION_JSON)
                .content("{\"menuPermissions\":[]}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void menuPermissionsWithEmptyPayloadForProtectedRoleIs403NotInputError() throws Exception {
        org.mockito.Mockito.doThrow(forbidden()).when(systemRoleService).requireMenuPermissionsEditable(1L, 2L, true);

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .put("/api/v1/system/roles/2/menu-permissions")
                .principal(adminAuthentication).contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void listPassesPlatformAdminFlagFromAuthenticatedUser() throws Exception {
        when(systemRoleService.listRoles(1L, true)).thenReturn(Collections.emptyList());
        when(systemRoleService.listRoles(1L, false)).thenReturn(Collections.emptyList());

        mockMvc.perform(get("/api/v1/system/roles").principal(adminAuthentication)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/system/roles").principal(authenticationFor("ADMIN"))).andExpect(status().isOk());
        org.mockito.Mockito.verify(systemRoleService).listRoles(1L, true);
        org.mockito.Mockito.verify(systemRoleService).listRoles(1L, false);
    }

    @Test
    void usersOfMissingOrHiddenRoleReturns404() throws Exception {
        when(systemRoleService.listRoleUsers(1L, 2L, false)).thenThrow(
                new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "역할을 찾을 수 없습니다."));

        mockMvc.perform(get("/api/v1/system/roles/2/users").principal(authenticationFor("ADMIN")))
                .andExpect(status().isNotFound());
    }

    @Test
    void ordinaryValidationErrorsStillReturnInputCheckResult() throws Exception {
        when(systemRoleService.createRole(eq(1L), any(), anyBoolean())).thenThrow(new IllegalArgumentException("역할 코드는 필수입니다."));

        mockMvc.perform(post("/api/v1/system/roles").principal(adminAuthentication)
                .contentType(MediaType.APPLICATION_JSON).content("{\"roleNm\":\"x\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.resultCode").value(900));
    }

    @Test
    void platformAdminFlagOfRoleUserMappingComesFromTheAuthenticatedUser() throws Exception {
        when(systemRoleService.assignUserToRole(eq(1L), eq(2L), any(SystemRoleUserAssignRequestVO.class), eq(true)))
                .thenReturn(new SystemRoleUserVO());
        when(systemRoleService.assignUserToRole(eq(1L), eq(2L), any(SystemRoleUserAssignRequestVO.class), eq(false)))
                .thenReturn(new SystemRoleUserVO());
        when(systemRoleService.removeUserFromRole(1L, 2L, 101L, false)).thenReturn(true);
        when(systemRoleService.listRoleUsers(1L, 2L, false))
                .thenReturn(new SystemRoleUserMapListVO(Collections.<SystemRoleUserVO>emptyList(),
                        Collections.<SystemRoleUserVO>emptyList()));

        mockMvc.perform(post("/api/v1/system/roles/2/users").principal(adminAuthentication)
                .contentType(MediaType.APPLICATION_JSON).content("{\"loginId\":101}")).andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/system/roles/2/users").principal(authenticationFor("ADMIN"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"loginId\":101,\"platformAdmin\":true}"))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/v1/system/roles/2/users/101").principal(authenticationFor("TENANT_ADMIN")))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/system/roles/2/users").principal(authenticationFor("ADMIN")))
                .andExpect(status().isOk());

        org.mockito.Mockito.verify(systemRoleService).assignUserToRole(eq(1L), eq(2L),
                any(SystemRoleUserAssignRequestVO.class), eq(true));
        org.mockito.Mockito.verify(systemRoleService).assignUserToRole(eq(1L), eq(2L),
                any(SystemRoleUserAssignRequestVO.class), eq(false));
        org.mockito.Mockito.verify(systemRoleService).removeUserFromRole(1L, 2L, 101L, false);
        org.mockito.Mockito.verify(systemRoleService).listRoleUsers(1L, 2L, false);
    }

    @Test
    void roleActionsFollowRolesMenuPermissionAndMenuPermissionSaveFollowsMenusMenu() throws Exception {
        MockMvc limited = MockMvcBuilders.standaloneSetup(new SystemRoleApiController(
                new egovframework.com.cmm.util.ResultVoHelper(), systemRoleService,
                egovframework.let.system.protection.MenuGrantTestSupport.guard(true, false, true, false,
                        "/settings/system/roles")))
                .setCustomArgumentResolvers(new AuthenticationPrincipalResolver()).build();

        limited.perform(delete("/api/v1/system/roles/2/users/101").principal(authenticationFor("TENANT_USER")))
                .andExpect(status().isForbidden());
        limited.perform(put("/api/v1/system/roles/2/menu-permissions").principal(authenticationFor("TENANT_USER"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"menuPermissions\":[]}"))
                .andExpect(status().isForbidden());
        org.mockito.Mockito.verify(systemRoleService, org.mockito.Mockito.never())
                .removeUserFromRole(any(), any(), any(), org.mockito.ArgumentMatchers.anyBoolean());
    }

    private UsernamePasswordAuthenticationToken authenticationFor(String roleCode) {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setId("u1");
        user.setRoleCode(roleCode);
        return new UsernamePasswordAuthenticationToken(user, null, Collections.emptyList());
    }

    private static class AuthenticationPrincipalResolver implements HandlerMethodArgumentResolver {

        @Override
        public boolean supportsParameter(MethodParameter parameter) {
            return parameter.hasParameterAnnotation(AuthenticationPrincipal.class);
        }

        @Override
        public Object resolveArgument(
                MethodParameter parameter,
                ModelAndViewContainer modelAndViewContainer,
                NativeWebRequest webRequest,
                org.springframework.web.bind.support.WebDataBinderFactory binderFactory) {
            return ((UsernamePasswordAuthenticationToken) webRequest.getUserPrincipal()).getPrincipal();
        }
    }
}
