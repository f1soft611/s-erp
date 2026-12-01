package egovframework.let.system.modules.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Collections;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.system.modules.domain.model.SystemModuleSaveRequestVO;
import egovframework.let.system.modules.domain.model.SystemModuleVO;
import egovframework.let.system.modules.service.SystemModuleService;

class SystemModuleApiControllerTest {

    private final SystemModuleService service = mock(SystemModuleService.class);
    private final SystemModuleApiController controller =
            new SystemModuleApiController(new ResultVoHelper(), service);

    private LoginVO user(String roleCode) {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setId("u1");
        user.setRoleCode(roleCode);
        return user;
    }

    private void assertForbidden(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void nonPlatformCannotCreateUpdateDeleteModule() throws Exception {
        for (String role : new String[] { "TENANT_ADMIN", "ADMIN", "TENANT_USER", null }) {
            final LoginVO u = user(role);
            assertForbidden(() -> controller.createModule(new SystemModuleSaveRequestVO(), u));
            assertForbidden(() -> controller.updateModule(1L, new SystemModuleSaveRequestVO(), u));
            assertForbidden(() -> controller.deleteModule(1L, u));
        }
        verify(service, never()).createModule(anyLong(), any(SystemModuleSaveRequestVO.class));
        verify(service, never()).updateModule(anyLong(), anyLong(), any(SystemModuleSaveRequestVO.class));
        verify(service, never()).deleteModule(anyLong(), anyLong());
    }

    @Test
    void platformAdminCanManageModule() throws Exception {
        SystemModuleVO saved = new SystemModuleVO();
        when(service.createModule(eq(1L), any(SystemModuleSaveRequestVO.class))).thenReturn(saved);
        when(service.updateModule(eq(1L), eq(5L), any(SystemModuleSaveRequestVO.class))).thenReturn(saved);
        LoginVO platform = user("PLATFORM_ADMIN");
        ResultVO created = controller.createModule(new SystemModuleSaveRequestVO(), platform);
        ResultVO updated = controller.updateModule(5L, new SystemModuleSaveRequestVO(), platform);
        ResultVO deleted = controller.deleteModule(5L, platform);
        assertThat(created.getResult()).containsKey("item");
        assertThat(updated.getResult()).containsKey("item");
        assertThat(deleted.getResult()).containsKey("message");
        verify(service).deleteModule(1L, 5L);
    }

    @Test
    void listExcludesPlatformOnlyForNonPlatform() throws Exception {
        when(service.listModules(1L, true)).thenReturn(Collections.<SystemModuleVO>emptyList());
        for (String role : new String[] { "TENANT_ADMIN", "ADMIN", null }) {
            controller.listModules(user(role));
        }
        verify(service, times(3)).listModules(1L, true);
        verify(service, never()).listModules(1L, false);
    }

    @Test
    void listIncludesPlatformOnlyForPlatform() throws Exception {
        when(service.listModules(1L, false)).thenReturn(Collections.<SystemModuleVO>emptyList());
        ResultVO result = controller.listModules(user("PLATFORM_ADMIN"));
        verify(service).listModules(1L, false);
        assertThat(result.getResult()).containsKey("resultList");
    }

    @Test
    void nullUserGets401OnWriteEndpoints() {
        assertThatThrownBy(() -> controller.createModule(new SystemModuleSaveRequestVO(), null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
        assertThatThrownBy(() -> controller.deleteModule(1L, null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    void invalidPlatformOnlyAtYieldsInputCheckError() throws Exception {
        when(service.createModule(eq(1L), any(SystemModuleSaveRequestVO.class)))
                .thenThrow(new IllegalArgumentException("플랫폼 전용 여부는 Y 또는 N이어야 합니다."));
        ResultVO result = controller.createModule(new SystemModuleSaveRequestVO(), user("PLATFORM_ADMIN"));
        assertThat(result.getResultCode()).isEqualTo(900);
        assertThat(result.getResult()).containsKey("message");
    }
}
