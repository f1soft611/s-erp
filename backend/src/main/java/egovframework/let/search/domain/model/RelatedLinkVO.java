package egovframework.let.search.domain.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 문서 연결 한 건(상위 ID → 하위 ID). */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class RelatedLinkVO {
    private long fromId;
    private long toId;
}
