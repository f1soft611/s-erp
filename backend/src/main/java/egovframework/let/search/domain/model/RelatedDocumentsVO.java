package egovframework.let.search.domain.model;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class RelatedDocumentsVO {
    private final List<RelatedItemVO> upstream;
    private final List<RelatedItemVO> downstream;
    /** 방향별 표시 상한을 넘어 잘렸는지. */
    private final boolean truncated;
}
