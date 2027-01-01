package egovframework.let.groupware.community.works.service.impl;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;

/** 컬럼별 상세검색 조건(JSON)을 검사해 Mapper 파라미터로 바꾼다. 컬럼은 그 표(방)의 사용 중인 것만 받는다. */
public final class WorksRowFilters {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final int MAX_VALUES = 100;

    private WorksRowFilters() {
    }

    static List<Map<String, Object>> parse(List<WorksColumnVO> columns, String json) {
        return parse(columns, json, "c");
    }

    /** prefix: 값 저장 키의 앞글자(업무 표 c, 방 항목 f). */
    public static List<Map<String, Object>> parse(List<WorksColumnVO> columns, String json, String prefix) {
        List<Map<String, Object>> filters = new ArrayList<>();
        if (!StringUtils.hasText(json)) {
            return filters;
        }
        for (Map<String, Object> source : read(json)) {
            WorksColumnVO column = column(columns, source);
            Map<String, Object> filter = new HashMap<>();
            String type = column.getType();
            // 진행률은 숫자와 같이 범위로 찾는다.
            if ("PROGRESS".equals(type)) {
                type = "NUMBER";
            }
            if ("NUMBER".equals(type) || "DATE".equals(type)) {
                putRange(filter, type, "from", text(source.get("from")));
                putRange(filter, type, "to", text(source.get("to")));
            } else if ("SELECT".equals(type)) {
                Object values = source.get("values");
                if (values instanceof List && !((List<?>) values).isEmpty()) {
                    if (((List<?>) values).size() > MAX_VALUES) {
                        throw bad();
                    }
                    List<String> ids = new ArrayList<>();
                    for (Object value : (List<?>) values) {
                        ids.add(String.valueOf(value));
                    }
                    filter.put("choices", ids);
                }
            } else {
                String value = text(source.get("value"));
                if (value != null) {
                    filter.put("value", likeEscape(value));
                }
            }
            if (!filter.isEmpty()) {
                filter.put("key", prefix + column.getColumnId());
                filter.put("type", type);
                filters.add(filter);
            }
        }
        return filters;
    }

    public static String likeEscape(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static List<Map<String, Object>> read(String json) {
        try {
            List<Map<String, Object>> items =
                    MAPPER.readValue(json, new TypeReference<List<Map<String, Object>>>() { });
            if (items == null || items.contains(null)) {
                throw bad();
            }
            return items;
        } catch (IOException e) {
            throw bad();
        }
    }

    private static WorksColumnVO column(List<WorksColumnVO> columns, Map<String, Object> source) {
        Object id = source.get("columnId");
        for (WorksColumnVO column : columns) {
            if (id instanceof Number && column.getColumnId() == ((Number) id).longValue()) {
                return column;
            }
        }
        throw bad();
    }

    private static void putRange(Map<String, Object> filter, String type, String name, String value) {
        if (value == null) {
            return;
        }
        if ("NUMBER".equals(type)) {
            try {
                new BigDecimal(value);
            } catch (NumberFormatException e) {
                throw bad();
            }
        } else if (!value.matches("\\d{4}-\\d{2}-\\d{2}")) {
            throw bad();
        }
        filter.put(name, value);
    }

    private static String text(Object value) {
        String text = value == null ? "" : String.valueOf(value).trim();
        return text.isEmpty() ? null : text;
    }

    private static ResponseStatusException bad() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "검색 조건을 확인해 주세요.");
    }
}
