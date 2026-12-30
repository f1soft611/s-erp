package egovframework.let.groupware.community.works.domain.model;

import java.math.BigDecimal;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@AllArgsConstructor
public class WorksChartPointVO {
    private String key;
    private String label;
    private BigDecimal value;
}
