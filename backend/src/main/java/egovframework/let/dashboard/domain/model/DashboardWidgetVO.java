package egovframework.let.dashboard.domain.model;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** 사용자별 위젯 설정 한 건. 좌표는 3칸 격자 기준이다. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class DashboardWidgetVO {
    private String key;
    private Integer x;
    private Integer y;
    private Boolean enabled;
}
