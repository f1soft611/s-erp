package egovframework.let.groupware.community.workspace.service.impl;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.groupware.community.works.service.impl.WorksRowFilters;

/** 표 보기의 조회 조건. 표와 차트가 같은 행을 센다. */
final class WorkspaceSheetCondition {

    private WorkspaceSheetCondition() {
    }

    static Map<String, Object> params(WorkspaceFieldSupport fieldSupport, Long tenantId, Long roomId, String keyword,
            String createdFrom, String createdTo, String filters, String statusIds) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("roomId", roomId);
        LocalDate to = date(createdTo, LocalDate.now());
        params.put("createdTo", to.toString());
        params.put("createdFrom", date(createdFrom, to.minusMonths(1)).toString());
        params.put("keyword", StringUtils.hasText(keyword) ? WorksRowFilters.likeEscape(unescape(keyword.trim())) : null);
        params.put("filters", StringUtils.hasText(filters)
                ? fieldSupport.filters(tenantId, roomId, unescape(filters)) : null);
        params.put("statusIds", ids(statusIds));
        return params;
    }

    private static LocalDate date(String value, LocalDate fallback) {
        if (!StringUtils.hasText(value)) {
            return fallback;
        }
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "작성일을 확인해 주세요.");
        }
    }

    /** 공통 XSS 필터(HTMLTagFilter)가 요청 파라미터에 넣은 문자 참조를 되돌린다. &amp; 는 마지막에 푼다. */
    private static String unescape(String value) {
        return value.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'")
                .replace("&amp;", "&");
    }

    private static List<Long> ids(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        List<Long> ids = new ArrayList<>();
        for (String part : value.split(",")) {
            if (!part.trim().matches("\\d{1,18}")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "검색 조건을 확인해 주세요.");
            }
            ids.add(Long.valueOf(part.trim()));
        }
        return ids;
    }
}
