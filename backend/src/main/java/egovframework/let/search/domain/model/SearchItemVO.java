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

    public SearchItemVO(Long id, String type, String title, String description, String path) {
        this(id, type, title, description, path, null);
    }
}
