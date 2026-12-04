package egovframework.let.pr.processdefect.domain.model;

import java.util.ArrayList;
import java.util.List;
import lombok.Data;

/** 공정-불량항목 연결 배치 변경. 추가는 불량항목 ID만, 삭제는 매핑 ID만 받는다(수정 없음). */
@Data
public class ProcessDefectLinkChangesVO {
    private List<Long> addedDefectItemIds = new ArrayList<>();
    private List<Long> deletedMapIds = new ArrayList<>();
}
