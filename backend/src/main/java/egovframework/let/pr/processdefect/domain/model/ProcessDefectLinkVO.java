package egovframework.let.pr.processdefect.domain.model;

import lombok.Data;

/** 공정에 연결된 불량항목 1건(우측 그리드 행). */
@Data
public class ProcessDefectLinkVO {
    private Long mapId;
    private Long defectItemId;
    private String name;
    private String unitCode;
    private int sortSeq;
}
