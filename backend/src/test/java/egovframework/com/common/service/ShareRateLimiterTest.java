package egovframework.com.common.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

import org.junit.jupiter.api.Test;

class ShareRateLimiterTest {

    static class MutableClock extends Clock {
        Instant now = Instant.parse("2026-11-30T00:00:00Z");

        @Override
        public ZoneId getZone() {
            return ZoneId.of("UTC");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    @Test
    void allowsUpToTheLimitPerMinutePerKeyThenRecovers() {
        MutableClock clock = new MutableClock();
        ShareRateLimiter limiter = new ShareRateLimiter(3, clock);

        assertThat(limiter.tryAcquire("a")).isTrue();
        assertThat(limiter.tryAcquire("a")).isTrue();
        assertThat(limiter.tryAcquire("a")).isTrue();
        assertThat(limiter.tryAcquire("a")).isFalse();
        assertThat(limiter.tryAcquire("b")).isTrue();

        clock.now = clock.now.plusSeconds(61);
        assertThat(limiter.tryAcquire("a")).isTrue();
    }

    @Test
    void securityConfigLetsPublicShareApiPassWithoutLogin() throws Exception {
        java.lang.reflect.Field field = egovframework.com.security.SecurityConfig.class
                .getDeclaredField("AUTH_WHITELIST");
        field.setAccessible(true);
        String[] whitelist = (String[]) field.get(new egovframework.com.security.SecurityConfig());
        assertThat(whitelist).contains("/api/public/**");
    }
}
