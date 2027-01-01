package egovframework.let.groupware.community.works.service.impl;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;
import egovframework.let.groupware.community.works.domain.model.WorksImportRowVO;
import egovframework.let.groupware.community.works.domain.model.WorksOptionVO;

/** 엑셀 한 행의 화면 표시 글자를 저장 값으로 바꾼다. 업무 표와 방 표가 함께 쓴다. 형식 확인은 값 검증이 한다. */
public final class WorksImportValues {

    private WorksImportValues() {
    }

    /** 화면 표시 글자를 저장 값으로 바꾼다. 형식 확인은 값 검증이 한다. */
    public static Map<String, Object> convert(List<WorksColumnVO> columns, WorksImportRowVO row,
            List<Map<String, Object>> users, List<Map<String, Object>> departments, String prefix) {
        Map<String, Object> values = new LinkedHashMap<>();
        Map<Long, Object> userDepartments = new HashMap<>();
        for (WorksColumnVO column : columns) {
            String text = row.getValues().get(column.getName());
            text = text == null ? "" : text.trim();
            if (text.isEmpty()) {
                continue;
            }
            Object value = text;
            if ("SELECT".equals(column.getType())) {
                for (WorksOptionVO option : column.getOptions()) {
                    if (option.getName().equals(text)) {
                        value = option.getId();
                    }
                }
            } else if ("USER".equals(column.getType())) {
                Map<String, Object> found = find(column, users, "employeeNo", text);
                value = found.get("id");
                userDepartments.put(column.getColumnId(), found.get("departmentId"));
            } else if ("DEPARTMENT".equals(column.getType())) {
                value = find(column, departments, null, text).get("id");
            }
            values.put(prefix + column.getColumnId(), value);
        }
        for (WorksColumnVO column : columns) {
            Object department = userDepartments.get(column.getAutoFromColumnId());
            if ("DEPARTMENT".equals(column.getType()) && department != null) {
                values.putIfAbsent(prefix + column.getColumnId(), department);
            }
        }
        return values;
    }

    /** 코드(사번)가 먼저, 없으면 이름. 이름이 같은 대상이 여럿이면 고를 수 없다. */
    private static Map<String, Object> find(WorksColumnVO column, List<Map<String, Object>> directory, String codeKey,
            String text) {
        List<Map<String, Object>> named = new ArrayList<>();
        for (Map<String, Object> entry : directory) {
            if (codeKey != null && text.equals(entry.get(codeKey))) {
                return entry;
            }
            if (text.equals(entry.get("name"))) {
                named.add(entry);
            }
        }
        if (named.size() == 1) {
            return named.get(0);
        }
        String reason = named.isEmpty() ? "찾을 수 없습니다: " + text
                : "이름이 같은 대상이 여럿입니다" + (codeKey == null ? ": " : ". 사번을 입력하세요: ") + text;
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, column.getName() + ": " + reason);
    }
}
