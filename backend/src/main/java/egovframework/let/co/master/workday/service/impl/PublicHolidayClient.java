package egovframework.let.co.master.workday.service.impl;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * 한국천문연구원 특일정보(공휴일) 조회.
 * 요청 URL 에 인증키가 들어가므로 예외 메시지·원인·로그에 URL 을 남기지 않는다.
 */
@Component("publicHolidayClient")
public class PublicHolidayClient {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private static final String FETCH_FAILED = "공휴일 정보를 가져오지 못했습니다.";

    @Value("${holiday.api.url:https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getRestDeInfo}")
    private String apiUrl;

    @Value("${holiday.api.service-key:}")
    private String serviceKey;

    @Value("${holiday.api.timeout-ms:5000}")
    private int timeoutMs;

    public Map<LocalDate, String> fetchHolidays(int year) {
        if (!StringUtils.hasText(serviceKey)) {
            throw new HolidayApiException(FETCH_FAILED + " (공휴일 API 인증키가 설정되지 않았습니다.)");
        }
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(apiUrl
                    + "?serviceKey=" + URLEncoder.encode(serviceKey.trim(), "UTF-8")
                    + "&solYear=" + year + "&numOfRows=100&_type=json").openConnection();
            connection.setConnectTimeout(timeoutMs);
            connection.setReadTimeout(timeoutMs);
            connection.setRequestProperty("Accept", "application/json");
            int status = connection.getResponseCode();
            if (status < 200 || status >= 300) {
                throw new HolidayApiException(FETCH_FAILED + " (HTTP " + status + ")");
            }
            try (InputStream input = connection.getInputStream()) {
                return parseHolidays(read(input));
            }
        } catch (IOException ex) {
            // 원인 예외의 메시지에 URL 이 들어갈 수 있어 연결하지 않는다.
            throw new HolidayApiException(FETCH_FAILED);
        } finally {
            if (connection != null) {
                connection.disconnect();
            }
        }
    }

    public static Map<LocalDate, String> parseHolidays(String responseBody) throws IOException {
        JsonNode response = OBJECT_MAPPER.readTree(responseBody).path("response");
        String resultCode = response.path("header").path("resultCode").asText();
        if (!"00".equals(resultCode)) {
            throw new HolidayApiException(FETCH_FAILED
                    + " (" + response.path("header").path("resultMsg").asText(resultCode) + ")");
        }
        Map<LocalDate, String> holidays = new LinkedHashMap<>();
        // 0건이면 items 가 빈 문자열, 1건이면 item 이 객체로 온다.
        JsonNode item = response.path("body").path("items").path("item");
        if (item.isArray()) {
            for (JsonNode row : item) {
                addHoliday(holidays, row);
            }
        } else if (item.isObject()) {
            addHoliday(holidays, item);
        }
        return holidays;
    }

    private static void addHoliday(Map<LocalDate, String> holidays, JsonNode row) {
        if (!"Y".equals(row.path("isHoliday").asText())) {
            return;
        }
        LocalDate date = LocalDate.parse(row.path("locdate").asText(), DateTimeFormatter.BASIC_ISO_DATE);
        holidays.merge(date, row.path("dateName").asText().trim(), (before, added) -> before + ", " + added);
    }

    private static String read(InputStream input) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[4096];
        int length;
        while ((length = input.read(buffer)) != -1) {
            output.write(buffer, 0, length);
        }
        return output.toString("UTF-8");
    }
}
