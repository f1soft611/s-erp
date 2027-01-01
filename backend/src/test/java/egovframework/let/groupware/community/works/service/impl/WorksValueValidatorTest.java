package egovframework.let.groupware.community.works.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;
import egovframework.let.groupware.community.works.domain.model.WorksOptionVO;

class WorksValueValidatorTest {

    private static WorksColumnVO column(long id, String type, boolean required) {
        WorksColumnVO column = new WorksColumnVO();
        column.setColumnId(id);
        column.setName("항목" + id);
        column.setType(type);
        column.setRequired(required);
        if ("SELECT".equals(type)) {
            column.getOptions().add(new WorksOptionVO("a", "정비"));
        }
        return column;
    }

    private static Map<String, Object> value(String key, Object value) {
        Map<String, Object> values = new HashMap<>();
        values.put(key, value);
        return values;
    }

    private static String reason(WorksColumnVO column, Map<String, Object> values) {
        return assertThrows(ResponseStatusException.class,
                () -> WorksValueValidator.validate(Collections.singletonList(column), values)).getReason();
    }

    @Test
    void rejectsEmptyRequired() {
        assertThat(reason(column(1, "TEXT", true), value("c1", "  "))).isEqualTo("항목1: 필수 입력입니다.");
    }

    @Test
    void rejectsBadDate() {
        assertThat(reason(column(1, "DATE", false), value("c1", "2026-02-30"))).startsWith("항목1: ");
    }

    @Test
    void rejectsNumberWithSevenDecimalsOrSixteenDigits() {
        assertThat(reason(column(1, "NUMBER", false), value("c1", "0.0000001"))).startsWith("항목1: ");
        assertThat(reason(column(1, "NUMBER", false), value("c1", "1000000000000000"))).startsWith("항목1: ");
        assertThat(reason(column(1, "NUMBER", false), value("c1", "abc"))).startsWith("항목1: ");
    }

    @Test
    void rejectsProgressOutsideZeroToHundred() {
        assertThat(reason(column(1, "PROGRESS", false), value("c1", "101"))).isEqualTo("항목1: 0부터 100까지 입력하세요.");
        assertThat(reason(column(1, "PROGRESS", false), value("c1", "-1"))).startsWith("항목1: ");
        assertThat(WorksValueValidator.validate(Collections.singletonList(column(1, "PROGRESS", false)), value("c1", "100")))
                .containsEntry("c1", new BigDecimal("100"));
    }

    @Test
    void rejectsUnknownOptionAndUnknownKey() {
        assertThat(reason(column(1, "SELECT", false), value("c1", "z"))).startsWith("항목1: ");
        assertThat(reason(column(1, "TEXT", false), value("c9", "x"))).isEqualTo("알 수 없는 항목입니다: c9");
    }

    @Test
    void normalizesValuesAndFillsEveryColumn() {
        Map<String, Object> values = value("c1", "1,500.50".replace(",", ""));
        values.put("c3", 7);
        Map<String, Object> result = WorksValueValidator.validate(
                Arrays.asList(column(1, "NUMBER", false), column(2, "TEXT", false), column(3, "USER", false)), values);
        assertThat(result.get("c1")).isEqualTo(new BigDecimal("1500.50"));
        assertThat(result).containsEntry("c2", null).containsEntry("c3", 7L);
    }

    @Test
    void updateKeepsColumnsTheClientDidNotSend() {
        // 화면을 연 뒤에 추가된 컬럼은 요청에 없다. 채워 넣으면 다른 사용자의 값이 지워진다.
        Map<String, Object> result = WorksValueValidator.validateChanges(
                Arrays.asList(column(1, "TEXT", false), column(2, "TEXT", true)), value("c1", ""));
        assertThat(result).containsOnlyKeys("c1").containsEntry("c1", null);
    }

    @Test
    void updateStillRejectsEmptyRequiredAndUnknownKey() {
        assertThrows(ResponseStatusException.class, () -> WorksValueValidator.validateChanges(
                Collections.singletonList(column(1, "TEXT", true)), value("c1", null)));
        assertThrows(ResponseStatusException.class, () -> WorksValueValidator.validateChanges(
                Collections.singletonList(column(1, "TEXT", false)), value("c9", "x")));
    }
}
