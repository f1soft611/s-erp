package egovframework.let.groupware.community.works.service.impl;

import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.util.StringUtils;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;

import egovframework.let.groupware.community.works.domain.model.WorksChartVO;
import egovframework.let.groupware.community.works.domain.model.WorksOptionVO;

/** options_json·values_json 직렬화. 숫자는 BigDecimal 로 읽어 자릿수를 잃지 않는다. */
public final class WorksJson {

    private static final ObjectMapper MAPPER =
            new ObjectMapper().enable(DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS);

    private WorksJson() {
    }

    public static String write(Object value) {
        try {
            return MAPPER.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    public static List<WorksOptionVO> readOptions(String json) {
        if (!StringUtils.hasText(json)) {
            return new ArrayList<>();
        }
        try {
            return MAPPER.readValue(json, new TypeReference<List<WorksOptionVO>>() { });
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    public static List<WorksChartVO> readCharts(String json) {
        try {
            return MAPPER.readValue(json, new TypeReference<List<WorksChartVO>>() { });
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    public static Map<String, Object> readValues(String json) {
        if (!StringUtils.hasText(json)) {
            return new LinkedHashMap<>();
        }
        try {
            return MAPPER.readValue(json, new TypeReference<LinkedHashMap<String, Object>>() { });
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }
}
