package egovframework.let.groupware.community.works.service.impl;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;

/** 행 조회와 차트 집계가 함께 쓰는 검색 조건(Mapper 의 rowFilterSql 파라미터). */
final class WorksRowSearch {

    private WorksRowSearch() {
    }

    static Map<String, Object> params(Long tenantId, Long appId, List<WorksColumnVO> columns, String keyword,
            String filters, String createdFrom, String createdTo) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("appId", appId);
        keyword = unescape(keyword);
        filters = unescape(filters);
        params.put("keyword", StringUtils.hasText(keyword) ? WorksRowFilters.likeEscape(keyword.trim()) : null);
        // 행이 많아져도 전체를 훑지 않도록 작성일 범위를 항상 건다. 비어 있으면 최근 한 달.
        LocalDate to = date(createdTo, LocalDate.now());
        params.put("createdTo", to.toString());
        params.put("createdFrom", date(createdFrom, to.minusMonths(1)).toString());
        params.put("filters", WorksRowFilters.parse(columns, filters));
        return params;
    }

    /**
     * 공통 XSS 필터(HTMLTagFilter)가 요청 파라미터에 넣은 문자 참조를 되돌린다. 검색 값은 바인드 변수로만 쓰고
     * 응답에 다시 내보내지 않는다. &amp; 는 마지막에 풀어야 두 번 풀리지 않는다.
     */
    private static String unescape(String value) {
        return value == null ? null
                : value.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'")
                        .replace("&amp;", "&");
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
}
