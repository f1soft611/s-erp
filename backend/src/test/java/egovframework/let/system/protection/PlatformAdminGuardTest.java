package egovframework.let.system.protection;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;

class PlatformAdminGuardTest {

    private LoginVO user(String roleCode) {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setRoleCode(roleCode);
        return user;
    }

    @Test
    void platformAdminPasses() {
        assertTrue(PlatformAdminGuard.isPlatformAdmin(user("PLATFORM_ADMIN")));
        PlatformAdminGuard.requirePlatformAdmin(user("PLATFORM_ADMIN"));
    }

    @Test
    void otherRoleGets403() {
        for (String role : new String[] { "TENANT_ADMIN", "TENANT_USER", "ADMIN", null, "" }) {
            ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                    () -> PlatformAdminGuard.requirePlatformAdmin(user(role)));
            assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
            assertEquals("플랫폼 관리자 전용 기능입니다.", ex.getReason());
        }
    }

    @Test
    void nullUserGets401() {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> PlatformAdminGuard.requirePlatformAdmin(null));
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
        assertFalse(PlatformAdminGuard.isPlatformAdmin(null));
    }

    @Test
    void userWithoutTenantGets401() {
        LoginVO user = user("PLATFORM_ADMIN");
        user.setTenantId(null);
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> PlatformAdminGuard.requirePlatformAdmin(user));
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
    }

    @Test
    void roleCodeWithSpacesIsTrimmed() {
        assertTrue(PlatformAdminGuard.isPlatformAdmin(user("  PLATFORM_ADMIN ")));
        assertTrue(PlatformAdminGuard.isPlatformAdminRole(" PLATFORM_ADMIN\t"));
    }

    @Test
    void roleCodeIsCaseSensitive() {
        assertFalse(PlatformAdminGuard.isPlatformAdmin(user("platform_admin")));
        assertFalse(PlatformAdminGuard.isPlatformAdminRole("Platform_Admin"));
        assertThrows(ResponseStatusException.class,
                () -> PlatformAdminGuard.requirePlatformAdmin(user("platform_admin")));
    }

    @Test
    void nullOrBlankRoleIsNotPlatformAdmin() {
        assertFalse(PlatformAdminGuard.isPlatformAdminRole(null));
        assertFalse(PlatformAdminGuard.isPlatformAdminRole(""));
        assertFalse(PlatformAdminGuard.isPlatformAdminRole("   "));
    }
}
