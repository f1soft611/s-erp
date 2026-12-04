package egovframework.let.pr.workplaceworker.domain.model;

import lombok.Data;

/** 작업장 목록 행(좌측). 읽기 전용이며 공정관리 화면에서 관리한다. */
@Data
public class WorkplaceRowVO {
    private Long groupId;
    private String name;
    private boolean inactive;
    private int workerCount;
}
