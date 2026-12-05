package egovframework.let.pr.workplaceworker.domain.model;

import lombok.Data;

/** 작업장에 등록된 작업자 한 명(우측 그리드 행). */
@Data
public class WorkplaceWorkerRowVO {
    private Long mapId;
    private Long userId;
    private String userNm;
    private String departmentNm;
    private boolean teamLeader;
    private int sortSeq;
}
