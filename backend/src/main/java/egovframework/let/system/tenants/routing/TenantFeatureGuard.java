package egovframework.let.system.tenants.routing;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** 공개 주소만으로는 어느 테넌트인지 알 수 없는 기능을 새 테넌트에서 막는다(⑤-2에서 해제). */
public final class TenantFeatureGuard {

    private TenantFeatureGuard() {
    }

    public static void requireCentralDb() {
        if (TenantDbContext.current() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이 기능은 새 테넌트에서 아직 사용할 수 없습니다.");
        }
    }
}
