package egovframework.let.co.master.workday.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import egovframework.let.co.master.workday.service.impl.PublicHolidayClient;

class PublicHolidayClientTest {

    private static String body(String items) {
        return "{\"response\":{\"header\":{\"resultCode\":\"00\"},\"body\":{\"items\":" + items + "}}}";
    }

    @Test
    void readsOnlyHolidaysAndJoinsNamesOfTheSameDay() throws Exception {
        Map<LocalDate, String> holidays = PublicHolidayClient.parseHolidays(body("{\"item\":["
                + "{\"dateName\":\"어린이날\",\"isHoliday\":\"Y\",\"locdate\":20250505},"
                + "{\"dateName\":\"부처님오신날\",\"isHoliday\":\"Y\",\"locdate\":20250505},"
                + "{\"dateName\":\"제헌절\",\"isHoliday\":\"N\",\"locdate\":20250717}]}"));
        assertThat(holidays).hasSize(1).containsEntry(LocalDate.of(2025, 5, 5), "어린이날, 부처님오신날");
    }

    @Test
    void handlesSingleObjectAndEmptyItems() throws Exception {
        assertThat(PublicHolidayClient.parseHolidays(body(
                "{\"item\":{\"dateName\":\"성탄절\",\"isHoliday\":\"Y\",\"locdate\":20261225}}")))
                .containsKey(LocalDate.of(2026, 12, 25));
        assertThat(PublicHolidayClient.parseHolidays(body("\"\""))).isEmpty();
    }

    @Test
    void failsOnErrorResultCode() {
        assertThatThrownBy(() -> PublicHolidayClient.parseHolidays(
                "{\"response\":{\"header\":{\"resultCode\":\"30\",\"resultMsg\":\"KEY ERROR\"}}}"))
                .hasMessageContaining("KEY ERROR");
    }

    @Test
    void reportsMissingKey() {
        PublicHolidayClient client = client("http://127.0.0.1:1/x", "");
        assertThatThrownBy(() -> client.fetchHolidays(2027)).hasMessageContaining("인증키");
    }

    @Test
    void neverExposesTheKeyWhenTheCallFails() {
        PublicHolidayClient client = client("http://127.0.0.1:1/x", "SECRET-KEY-VALUE");
        assertThatThrownBy(() -> client.fetchHolidays(2027)).satisfies(error -> {
            assertThat(String.valueOf(error.getMessage())).doesNotContain("SECRET-KEY-VALUE", "127.0.0.1");
            assertThat(error.getCause()).isNull();
        });
    }

    private static PublicHolidayClient client(String url, String key) {
        PublicHolidayClient client = new PublicHolidayClient();
        ReflectionTestUtils.setField(client, "apiUrl", url);
        ReflectionTestUtils.setField(client, "serviceKey", key);
        ReflectionTestUtils.setField(client, "timeoutMs", 500);
        return client;
    }
}
