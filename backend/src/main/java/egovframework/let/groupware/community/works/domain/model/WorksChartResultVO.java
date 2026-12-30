package egovframework.let.groupware.community.works.domain.model;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@AllArgsConstructor
public class WorksChartResultVO {
    /** 내가 저장한 설정이면 true, 기본 차트면 false. */
    private boolean saved;
    private List<WorksChartVO> items;
}
