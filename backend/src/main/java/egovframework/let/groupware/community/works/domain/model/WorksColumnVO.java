package egovframework.let.groupware.community.works.domain.model;

import java.util.ArrayList;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnore;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorksColumnVO {
    private Long columnId;
    private String name;
    private String type;
    private boolean required;
    /** 그리드에서 일괄 입력을 쓰는 컬럼. */
    private boolean bulkEdit;
    private List<WorksOptionVO> options = new ArrayList<>();
    private Long autoFromColumnId;
    /** 저장 요청 전용: columns 배열에서 자동 입력 기준 컬럼의 위치. */
    private Integer autoFromIndex;
    @JsonIgnore
    private String optionsJson;
}
