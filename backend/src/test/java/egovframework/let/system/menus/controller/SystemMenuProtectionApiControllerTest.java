package egovframework.let.system.menus.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.system.menus.domain.model.SystemMenuPermissionSaveRequestVO;
import egovframework.let.system.menus.domain.model.SystemMenuSaveRequestVO;
import egovframework.let.system.menus.domain.model.SystemMenuVO;
import egovframework.let.system.menus.service.SystemMenuService;

/** 메뉴 구조 변경 API 의 플랫폼 관리자 보호(사양 20261201_001 §6.2) 검증. */
@ExtendWith(MockitoExtension.class)
class SystemMenuProtectionApiControllerTest {

    private static final String BASE = "/api/v1/system/menus";
    private static final String BODY = "{\"moduleId\":2,\"menuCode\":\"X\",\"menuNm\":\"X\"}";

    @Mock
    private SystemMenuService systemMenuService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        SystemMenuApiController controller = new SystemMenuApiController(new ResultVoHelper(), systemMenuService,
                new egovframework.let.system.protection.MenuPermissionGuard(systemMenuService));
        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setCustomArgumentResolvers(new PrincipalResolver()).build();
    }

    @Test
    void nonPlatformCannotCreateUpdateDeleteMenu() throws Exception {
        UsernamePasswordAuthenticationToken tenantAdmin = auth("TENANT_ADMIN");
        mockMvc.perform(post(BASE).principal(tenantAdmin).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isForbidden());
        mockMvc.perform(put(BASE + "/11").principal(tenantAdmin).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete(BASE + "/11").principal(tenantAdmin)).andExpect(status().isForbidden());
        verify(systemMenuService, never()).createMenu(any(), any());
        verify(systemMenuService, never()).updateMenu(any(), any(), any());
        verify(systemMenuService, never()).deleteMenu(any(), any());
    }

    @Test
    void nonPlatformCannotSaveMenuPermissions() throws Exception {
        mockMvc.perform(put(BASE + "/11/permissions").principal(auth("TENANT_ADMIN"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"permissionCodes\":[\"READ\"]}"))
                .andExpect(status().isForbidden());
        verify(systemMenuService, never()).replaceMenuPermissions(any(), any(), any(), anyBoolean());
    }

    @Test
    void unauthenticatedIsUnauthorizedBeforeAnyServiceCall() throws Exception {
        mockMvc.perform(post(BASE).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put(BASE + "/11").contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put(BASE + "/11/permissions").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete(BASE + "/11")).andExpect(status().isUnauthorized());
        verifyNoInteractions(systemMenuService);
    }

    @Test
    void platformAdminCanManageMenus() throws Exception {
        UsernamePasswordAuthenticationToken admin = auth("PLATFORM_ADMIN");
        SystemMenuVO menu = new SystemMenuVO();
        menu.setMenuId(11L);
        when(systemMenuService.createMenu(eq(1L), any(SystemMenuSaveRequestVO.class))).thenReturn(menu);
        when(systemMenuService.updateMenu(eq(1L), eq(11L), any(SystemMenuSaveRequestVO.class))).thenReturn(menu);
        when(systemMenuService.replaceMenuPermissions(eq(1L), eq(11L), any(SystemMenuPermissionSaveRequestVO.class), eq(true)))
                .thenReturn(menu);

        mockMvc.perform(post(BASE).principal(admin).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isCreated());
        mockMvc.perform(put(BASE + "/11").principal(admin).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isOk());
        mockMvc.perform(put(BASE + "/11/permissions").principal(admin).contentType(MediaType.APPLICATION_JSON)
                .content("{\"permissionCodes\":[\"READ\"]}")).andExpect(status().isOk());
        mockMvc.perform(delete(BASE + "/11").principal(admin)).andExpect(status().isOk());
        verify(systemMenuService).deleteMenu(1L, 11L);
    }

    @Test
    void listDecidesExcludePlatformOnlyFromAuthenticatedUserNotRequestParam() throws Exception {
        when(systemMenuService.listMenus(eq(1L), eq(2L), eq(true))).thenReturn(Collections.<SystemMenuVO>emptyList());
        when(systemMenuService.listMenus(eq(1L), eq(2L), eq(false))).thenReturn(Collections.<SystemMenuVO>emptyList());

        grantMenuPermission(true, false);
        mockMvc.perform(get(BASE).param("moduleId", "2").param("excludePlatformOnly", "false")
                .principal(auth("TENANT_ADMIN"))).andExpect(status().isOk());
        verify(systemMenuService).listMenus(1L, 2L, true);

        mockMvc.perform(get(BASE).param("moduleId", "2").principal(auth("PLATFORM_ADMIN")))
                .andExpect(status().isOk());
        verify(systemMenuService).listMenus(1L, 2L, false);
    }

    @Test
    void listWithRoleDecidesExcludePlatformOnlyFromAuthenticatedUser() throws Exception {
        when(systemMenuService.listMenus(eq(1L), eq(2L), eq(7L), eq(true)))
                .thenReturn(Collections.<SystemMenuVO>emptyList());
        grantMenuPermission(true, false);
        mockMvc.perform(get(BASE).param("moduleId", "2").param("roleId", "7").principal(auth("TENANT_ADMIN")))
                .andExpect(status().isOk());
        verify(systemMenuService).listMenus(1L, 2L, 7L, true);
    }

    @Test
    void listWithoutMenuReadPermissionIsForbiddenForNonPlatform() throws Exception {
        grantMenuPermission(false, true);
        mockMvc.perform(get(BASE).param("moduleId", "2").principal(auth("TENANT_USER")))
                .andExpect(status().isForbidden());
        verify(systemMenuService, never()).listMenus(any(), any(), anyBoolean());
    }

    @Test
    void nonPlatformWithMenuUpdateStillCannotSaveMenuButtonCodeDefinitions() throws Exception {
        mockMvc.perform(put(BASE + "/11/permissions").principal(auth("TENANT_USER"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"permissionCodes\":[\"READ\"]}"))
                .andExpect(status().isForbidden());
        verify(systemMenuService, never()).replaceMenuPermissions(any(), any(), any(), anyBoolean());
    }

    @Test
    void nonPlatformWithoutMenuUpdateCannotSaveMenuPermissions() throws Exception {
        mockMvc.perform(put(BASE + "/11/permissions").principal(auth("TENANT_USER"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"permissionCodes\":[\"READ\"]}"))
                .andExpect(status().isForbidden());
        verify(systemMenuService, never()).replaceMenuPermissions(any(), any(), any(), anyBoolean());
    }

    private void grantMenuPermission(boolean read, boolean update) throws Exception {
        egovframework.let.system.menus.domain.model.MenuPermissionVO permission =
                new egovframework.let.system.menus.domain.model.MenuPermissionVO();
        permission.setRead(read);
        permission.setUpdate(update);
        egovframework.let.system.menus.domain.model.MenuTreeNodeVO node =
                new egovframework.let.system.menus.domain.model.MenuTreeNodeVO();
        node.setPath("/settings/system/menus");
        node.setPermissions(permission);
        node.setChildren(Collections.<egovframework.let.system.menus.domain.model.MenuTreeNodeVO>emptyList());
        egovframework.let.system.menus.domain.model.MyMenuResponseVO response =
                new egovframework.let.system.menus.domain.model.MyMenuResponseVO();
        response.setMenus(Collections.singletonList(node));
        when(systemMenuService.getMyMenuTree(any(), any(), any(), any())).thenReturn(response);
    }

    private UsernamePasswordAuthenticationToken auth(String roleCode) {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setId("u1");
        user.setRoleCode(roleCode);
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
            java.security.Principal principal = webRequest.getUserPrincipal();
            return principal == null ? null : ((UsernamePasswordAuthenticationToken) principal).getPrincipal();
        }
    }
}
