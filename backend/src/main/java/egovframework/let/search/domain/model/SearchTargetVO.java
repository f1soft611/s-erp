package egovframework.let.search.domain.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

/** 화면이 문서 상세를 여는 데 필요한 값. parentId 는 출고의 출고의뢰 ID, openDate 는 생산 문서의 생산일. */
@Getter
@AllArgsConstructor
public class SearchTargetVO {
    private final String docType;
    private final Long id;
    private final Long parentId;
    private final String openDate;
}
