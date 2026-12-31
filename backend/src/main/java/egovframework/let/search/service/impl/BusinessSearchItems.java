package egovframework.let.search.service.impl;

import java.text.SimpleDateFormat;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.util.StringUtils;

import egovframework.let.search.domain.model.BusinessDocumentRowVO;
import egovframework.let.search.domain.model.SearchDocType;
import egovframework.let.search.domain.model.SearchItemVO;
import egovframework.let.search.domain.model.SearchTargetVO;

/** 업무 문서 행을 검색 결과 항목으로 바꾼다. */
final class BusinessSearchItems {
    private static final int REMARK_MAX_LENGTH = 30;

    private BusinessSearchItems() {
    }

    /** snippet 은 댓글 발췌(없으면 null). 제목이 있는 종류는 문서번호를 설명에 넣는다. */
    static SearchItemVO item(BusinessDocumentRowVO row, SearchDocType type, String snippet) {
        boolean titled = StringUtils.hasText(row.getTitle());
        String date = row.getCreatedAt() == null ? null : new SimpleDateFormat("yyyy-MM-dd").format(row.getCreatedAt());
        return new SearchItemVO(row.getDocId(), "DOCUMENT", titled ? row.getTitle() : row.getDocNo(),
                description(date, row.getContextName(), titled ? row.getDocNo() : null, row.getPartnerName(),
                        ellipsis(row.getRemark()), snippet),
                type.getReadMenuPath(), type.getLabel(),
                new SearchTargetVO(type.name(), row.getDocId(), row.getParentId(), row.getOpenDate()));
    }

    static String description(String... parts) {
        return Stream.of(parts).filter(StringUtils::hasText).collect(Collectors.joining(" · "));
    }

    private static String ellipsis(String text) {
        if (!StringUtils.hasText(text)) {
            return null;
        }
        String value = text.trim();
        if (value.codePointCount(0, value.length()) <= REMARK_MAX_LENGTH) {
            return value;
        }
        return value.substring(0, value.offsetByCodePoints(0, REMARK_MAX_LENGTH)) + "…";
    }
}
