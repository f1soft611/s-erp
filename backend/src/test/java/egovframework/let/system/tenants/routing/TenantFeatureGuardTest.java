package egovframework.let.system.tenants.routing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.Mockito.CALLS_REAL_METHODS;
import static org.mockito.Mockito.mock;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.common.service.impl.CommonShareServiceImpl;
import egovframework.com.common.service.impl.CommonShortLinkServiceImpl;
import egovframework.let.groupware.notification.service.impl.PushSubscriptionServiceImpl;


/** 공개 주소로 여는 기능은 테넌트를 구분할 수 있을 때까지 새 테넌트에서 만들지 않는다. */
class TenantFeatureGuardTest {

    @Test
    void passesInTheCentralDatabase() {
        TenantFeatureGuard.requireCentralDb();
    }

    @Test
    void refusesInATenantDatabase() {
        try (TenantDbContext.Scope scope = TenantDbContext.use("serp_t1111111111")) {
            Throwable thrown = catchThrowable(TenantFeatureGuard::requireCentralDb);

            assertThat(((ResponseStatusException) thrown).getStatus()).isEqualTo(HttpStatus.CONFLICT);
            assertThat(((ResponseStatusException) thrown).getReason()).isEqualTo("이 기능은 새 테넌트에서 아직 사용할 수 없습니다.");
        }
    }

    /** 의존성이 하나도 없는 객체가 409 를 낸다 = 저장·조회보다 먼저 거부한다. */
    @Test
    void theThreeFeaturesRefuseBeforeDoingAnything() {
        try (TenantDbContext.Scope scope = TenantDbContext.use("serp_t1111111111")) {
            CommonShareServiceImpl share = mock(CommonShareServiceImpl.class, CALLS_REAL_METHODS);
            CommonShortLinkServiceImpl shortLink = mock(CommonShortLinkServiceImpl.class, CALLS_REAL_METHODS);
            PushSubscriptionServiceImpl push = mock(PushSubscriptionServiceImpl.class, CALLS_REAL_METHODS);

            assertConflict(() -> share.create(1L, "u", "X", 1L, "t", "{}"));
            assertConflict(() -> shortLink.issueInternal(null, "X", 1L));
            assertConflict(() -> push.register(null, null));
        }
    }

    private static void assertConflict(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        Throwable thrown = catchThrowable(call);
        assertThat(thrown).isInstanceOf(ResponseStatusException.class);
        assertThat(((ResponseStatusException) thrown).getStatus()).isEqualTo(HttpStatus.CONFLICT);
    }
}
