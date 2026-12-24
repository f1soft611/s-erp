package egovframework.let.dashboard.domain.model;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** 위젯 설정 조회 응답이자 전체 교체 저장 요청. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class DashboardWidgetListVO {
    private List<DashboardWidgetVO> widgets;
}
