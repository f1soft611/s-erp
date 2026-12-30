package egovframework.let.groupware.community.works.domain.model;

import java.util.ArrayList;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

import lombok.Getter;
import lombok.Setter;

/** 차트 설정 한 건. data 는 조회 결과라 저장하지 않는다. */
@Getter
@Setter
public class WorksChartVO {
    private Long groupColumnId;
    private String measure;
    private Long sumColumnId;
    private String type;
    @JsonInclude(JsonInclude.Include.NON_EMPTY)
    private List<WorksChartPointVO> data = new ArrayList<>();
}
