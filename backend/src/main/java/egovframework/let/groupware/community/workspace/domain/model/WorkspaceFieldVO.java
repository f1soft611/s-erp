package egovframework.let.groupware.community.workspace.domain.model;

import java.util.ArrayList;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnore;

import egovframework.let.groupware.community.works.domain.model.WorksOptionVO;
import lombok.Getter;
import lombok.Setter;

/** 방의 항목. 종류·선택 항목 형식은 업무 표 컬럼과 같다. */
@Getter
@Setter
public class WorkspaceFieldVO {
    private Long fieldId;
    private String name;
    private String type;
    private boolean required;
    /** 표 보기(3단계)에서 쓰는 일괄 입력 여부. */
    private boolean bulkEdit;
    private List<WorksOptionVO> options = new ArrayList<>();
    private Long autoFromFieldId;
    /** 저장 요청 전용: fields 배열에서 자동 입력 기준 항목의 위치. */
    private Integer autoFromIndex;
    @JsonIgnore
    private String optionsJson;
}
