package egovframework.com.common.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.Set;

import org.junit.jupiter.api.Test;

class ShareCredentialGeneratorTest {

    private final ShareCredentialGenerator generator = new ShareCredentialGenerator();

    @Test
    void newCodeIsEightCharsFromUnambiguousAlphabetAndUnique() {
        Set<String> seen = new HashSet<String>();
        for (int i = 0; i < 1000; i++) {
            String code = generator.newCode();
            assertThat(code).matches("[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}");
            seen.add(code);
        }
        assertThat(seen).hasSize(1000);
    }

    @Test
    void newTokenIs43UrlSafeCharsAndUnique() {
        Set<String> seen = new HashSet<String>();
        for (int i = 0; i < 1000; i++) {
            String token = generator.newToken();
            assertThat(token).matches("[A-Za-z0-9_-]{43}");
            seen.add(token);
        }
        assertThat(seen).hasSize(1000);
    }

    @Test
    void newShortTokenIsCanonical22CharsAndUnique() {
        Set<String> seen = new HashSet<String>();
        for (int i = 0; i < 1000; i++) {
            String token = generator.newShortToken();
            assertThat(token).matches("[A-Za-z0-9_-]{21}[AQgw]");
            seen.add(token);
        }
        assertThat(seen).hasSize(1000);
    }

    @Test
    void matchesIgnoresCaseAndSurroundingSpacesButRejectsWrongCode() {
        String salt = generator.newSalt();
        String hash = generator.hash("ABCD2345", salt);

        assertThat(generator.matches("abcd2345", salt, hash)).isTrue();
        assertThat(generator.matches(" ABCD2345 ", salt, hash)).isTrue();
        assertThat(generator.matches("ABCD2346", salt, hash)).isFalse();
        assertThat(generator.matches(null, salt, hash)).isFalse();
        assertThat(generator.matches("ABCD2345", salt, null)).isFalse();
    }

    @Test
    void hashDiffersPerSalt() {
        assertThat(generator.hash("ABCD2345", "s1")).isNotEqualTo(generator.hash("ABCD2345", "s2"));
    }
}
