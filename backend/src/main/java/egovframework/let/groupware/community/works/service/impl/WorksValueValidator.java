package egovframework.let.groupware.community.works.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;
import egovframework.let.groupware.community.works.domain.model.WorksOptionVO;

/** 행 값의 형식 검증. 빈 값은 null이다. */
public final class WorksValueValidator {

    private static final DateTimeFormatter DATE =
            DateTimeFormatter.ofPattern("uuuu-MM-dd").withResolverStyle(ResolverStyle.STRICT);

    private WorksValueValidator() {
    }

    /** 새 행: 사용 중인 모든 컬럼의 값을 돌려준다. */
    static Map<String, Object> validate(List<WorksColumnVO> columns, Map<String, Object> values) {
        return check("c", columns, values, false);
    }

    /** 기존 행 수정: 보낸 컬럼만 돌려준다. 보내지 않은 컬럼은 저장된 값을 그대로 둔다. */
    static Map<String, Object> validateChanges(List<WorksColumnVO> columns, Map<String, Object> values) {
        return check("c", columns, values, true);
    }

    /** 값 키의 접두어가 다른 곳(방 항목 "f<id>")에서 쓴다. */
    public static Map<String, Object> validate(String prefix, List<WorksColumnVO> columns, Map<String, Object> values,
            boolean sentOnly) {
        return check(prefix, columns, values, sentOnly);
    }

    private static Map<String, Object> check(String prefix, List<WorksColumnVO> columns, Map<String, Object> values,
            boolean sentOnly) {
        Map<String, Object> source = values == null ? new LinkedHashMap<String, Object>() : values;
        Map<String, Object> result = new LinkedHashMap<>();
        for (WorksColumnVO column : columns) {
            String key = prefix + column.getColumnId();
            if (sentOnly && !source.containsKey(key)) {
                continue;
            }
            Object raw = source.get(key);
            String text = raw == null ? "" : String.valueOf(raw).trim();
            if (text.isEmpty()) {
                if (column.isRequired()) {
                    throw invalid(column, "필수 입력입니다.");
                }
                result.put(key, null);
                continue;
            }
            result.put(key, convert(column, text));
        }
        for (String key : source.keySet()) {
            if (!result.containsKey(key)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "알 수 없는 항목입니다: " + key);
            }
        }
        return result;
    }

    private static Object convert(WorksColumnVO column, String text) {
        switch (column.getType()) {
            case "NUMBER":
                return number(column, text);
            case "PROGRESS":
                BigDecimal progress = number(column, text);
                if (progress.signum() < 0 || progress.compareTo(BigDecimal.valueOf(100)) > 0) {
                    throw invalid(column, "0부터 100까지 입력하세요.");
                }
                return progress;
            case "DATE":
                try {
                    return LocalDate.parse(text, DATE).format(DATE);
                } catch (DateTimeParseException e) {
                    throw invalid(column, "날짜는 YYYY-MM-DD 형식으로 입력하세요.");
                }
            case "SELECT":
                for (WorksOptionVO option : column.getOptions()) {
                    if (option.getId().equals(text)) {
                        return text;
                    }
                }
                throw invalid(column, "선택 항목을 확인해 주세요.");
            case "USER":
            case "DEPARTMENT":
                try {
                    return Long.valueOf(text);
                } catch (NumberFormatException e) {
                    throw invalid(column, "선택창에서 골라 주세요.");
                }
            default:
                if (text.length() > 1000) {
                    throw invalid(column, "1000자 이하로 입력하세요.");
                }
                return text;
        }
    }

    private static BigDecimal number(WorksColumnVO column, String text) {
        BigDecimal value;
        try {
            value = new BigDecimal(text);
        } catch (NumberFormatException e) {
            throw invalid(column, "숫자를 입력하세요.");
        }
        BigDecimal stripped = value.stripTrailingZeros();
        if (Math.max(stripped.scale(), 0) > 6 || stripped.precision() - stripped.scale() > 15) {
            throw invalid(column, "정수 15자리, 소수 6자리까지 입력할 수 있습니다.");
        }
        return value;
    }

    private static ResponseStatusException invalid(WorksColumnVO column, String reason) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, column.getName() + ": " + reason);
    }
}
