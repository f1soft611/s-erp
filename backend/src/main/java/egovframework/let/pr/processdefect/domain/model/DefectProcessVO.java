package egovframework.let.pr.processdefect.domain.model;

import lombok.Data;

/** 좌측 공정 목록 행(조회 전용, 공정관리에서 등록·수정). */
@Data
public class DefectProcessVO {
    private Long processId;
    private String name;
    private boolean inactive;
    private int linkedDefectItemCount;
}
