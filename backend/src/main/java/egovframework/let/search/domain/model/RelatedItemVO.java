package egovframework.let.search.domain.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

/** 연관 문서 한 건. depth 는 화면에 보이는 조상 기준으로 1부터다. */
@Getter
@AllArgsConstructor
public class RelatedItemVO {
    private final SearchItemVO item;
    private final int depth;
}
