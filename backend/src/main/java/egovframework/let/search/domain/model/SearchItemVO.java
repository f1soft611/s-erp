package egovframework.let.search.domain.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class SearchItemVO {
    private final Long id;
    private final String type;
    private final String title;
    private final String description;
    private final String path;
    /** 문서 구분 표시명. 메뉴·공지에서는 null. */
    private final String docTypeLabel;
    /** 상세 열기 대상. 메뉴·전자결재·공지처럼 path 로 바로 열리는 항목은 null. */
    private final SearchTargetVO target;

    public SearchItemVO(Long id, String type, String title, String description, String path) {
        this(id, type, title, description, path, null, null);
    }

    public SearchItemVO(Long id, String type, String title, String description, String path, String docTypeLabel) {
        this(id, type, title, description, path, docTypeLabel, null);
    }
}
