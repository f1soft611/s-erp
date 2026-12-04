package egovframework.let.pr.workplaceworker.domain.model;

import lombok.Data;

/** 작업장에 새로 등록할 작업자 1건. */
@Data
public class WorkplaceWorkerAddVO {
    private Long userId;
    private boolean teamLeader;
}
