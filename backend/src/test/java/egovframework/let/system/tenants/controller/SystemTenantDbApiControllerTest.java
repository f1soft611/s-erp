package egovframework.let.system.tenants.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Collections;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.system.protection.MenuPermissionGuard;
import egovframework.let.system.tenants.domain.model.SystemTenantDbVO;
import egovframework.let.system.tenants.domain.model.TenantCreateRequestVO;
import egovframework.let.system.tenants.service.SystemTenantDbService;
import egovframework.let.system.tenants.service.TenantDbCreationService;

class SystemTenantDbApiControllerTest {

    private static final String MENU = "/settings/platform/tenants";

    private final MenuPermissionGuard menus = mock(MenuPermissionGuard.class);
    private final SystemTenantDbService service = mock(SystemTenantDbService.class);
    private final TenantDbCreationService creation = mock(TenantDbCreationService.class);
    private final egovframework.let.system.tenants.service.TenantMigrationService migration =
            mock(egovframework.let.system.tenants.service.TenantMigrationService.class);
    private final SystemTenantDbApiController controller =
            new SystemTenantDbApiController(new ResultVoHelper(), menus, service, creation, migration);

    private LoginVO user(String roleCode) {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setId("u1");
        user.setRoleCode(roleCode);
        return user;
    }

    private void assertStatus(org.assertj.core.api.ThrowableAssert.ThrowingCallable call, HttpStatus status) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(status));
    }

    @Test
    void platformAdminWithReadGetsList() throws Exception {
        when(service.listTenantDbs()).thenReturn(Collections.<SystemTenantDbVO>emptyList());
        LoginVO user = user("PLATFORM_ADMIN");

        ResultVO result = controller.list(user);

        verify(menus).require(user, MENU, MenuPermissionGuard.Action.READ);
        assertThat(result.getResult()).containsKey("resultList");
    }

    @Test
    void migrationNeedsThePlatformRoleAndTheUpdatePermission() throws Exception {
        assertStatus(() -> controller.migrate(7L, user("ADMIN")), HttpStatus.FORBIDDEN);
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(menus)
                .require(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.eq(MENU),
                        org.mockito.ArgumentMatchers.eq(MenuPermissionGuard.Action.UPDATE));
        assertStatus(() -> controller.migrate(7L, user("PLATFORM_ADMIN")), HttpStatus.FORBIDDEN);
        org.mockito.Mockito.verifyNoInteractions(migration);
    }

    @Test
    void otherRoleIsForbiddenAndNothingIsRead() throws Exception {
        assertStatus(() -> controller.list(user("TENANT_ADMIN")), HttpStatus.FORBIDDEN);
        verify(service, never()).listTenantDbs();
    }

    @Test
    void platformAdminWithoutReadIsForbidden() throws Exception {
        LoginVO user = user("PLATFORM_ADMIN");
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN))
                .when(menus).require(user, MENU, MenuPermissionGuard.Action.READ);

        assertStatus(() -> controller.list(user), HttpStatus.FORBIDDEN);
        verify(service, never()).listTenantDbs();
    }

    @Test
    void missingUserIsUnauthorized() {
        assertStatus(() -> controller.list(null), HttpStatus.UNAUTHORIZED);
    }

    @Test
    void creatingAndRetryingNeedTheCreatePermission() throws Exception {
        LoginVO user = user("PLATFORM_ADMIN");
        user.setUniqId("3");
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN))
                .when(menus).require(user, MENU, MenuPermissionGuard.Action.CREATE);
        TenantCreateRequestVO body = new TenantCreateRequestVO();

        assertStatus(() -> controller.create(body, user), HttpStatus.FORBIDDEN);
        assertStatus(() -> controller.retry(7L, body, user), HttpStatus.FORBIDDEN);
        assertStatus(() -> controller.create(body, user("TENANT_ADMIN")), HttpStatus.FORBIDDEN);
        verify(creation, never()).create(body, 3L);
        verify(creation, never()).retry(7L, body, 3L);
    }

    @Test
    void passesTheCallerToCreateAndRetry() throws Exception {
        LoginVO user = user("PLATFORM_ADMIN");
        user.setUniqId("3");
        TenantCreateRequestVO body = new TenantCreateRequestVO();

        controller.create(body, user);
        controller.retry(7L, body, user);

        verify(creation).create(body, 3L);
        verify(creation).retry(7L, body, 3L);
    }
}
