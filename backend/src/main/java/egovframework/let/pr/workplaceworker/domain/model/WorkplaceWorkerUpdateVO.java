package egovframework.let.pr.workplaceworker.domain.model;

import lombok.Data;

/** 조장 체크를 토글하는 기존 행 수정 1건. */
@Data
public class WorkplaceWorkerUpdateVO {
    private Long mapId;
    private boolean teamLeader;
}
