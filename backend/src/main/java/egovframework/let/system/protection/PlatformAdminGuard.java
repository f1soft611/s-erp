package egovframework.let.system.protection;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;

/**
 * 플랫폼 관리자(PLATFORM_ADMIN) 판정 공통 헬퍼. 역할코드는 trim 후 대소문자를 구분해 비교한다.
 * @author S-ERP
 * @since 2026.12.01
 * @version 1.0
 */
public final class PlatformAdminGuard {

    public static final String PLATFORM_ADMIN_ROLE = "PLATFORM_ADMIN";

    private PlatformAdminGuard() {
    }

    public static boolean isPlatformAdmin(LoginVO user) {
        return user != null && isPlatformAdminRole(user.getRoleCode());
    }

    public static boolean isPlatformAdminRole(String roleCode) {
        return roleCode != null && PLATFORM_ADMIN_ROLE.equals(roleCode.trim());
    }

    /** 인증 정보(사용자·테넌트)가 없으면 401, 플랫폼 관리자가 아니면 403. */
    public static void requirePlatformAdmin(LoginVO user) {
        if (user == null || user.getTenantId() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
        if (!isPlatformAdmin(user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "플랫폼 관리자 전용 기능입니다.");
        }
    }
}
