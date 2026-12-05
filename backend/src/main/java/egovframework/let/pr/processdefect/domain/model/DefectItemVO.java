package egovframework.let.pr.processdefect.domain.model;

import lombok.Data;

/** 불량항목 마스터 행. id는 `d:<defectItemId>`(저장됨) 또는 `d:new-<uuid>`(신규)다. */
@Data
public class DefectItemVO {
    private String id;
    private Long defectItemId;
    private String name;
    private String unitCode;
    private String useAt;
    private int sortOrder;
    private int linkedProcessCount;
}
