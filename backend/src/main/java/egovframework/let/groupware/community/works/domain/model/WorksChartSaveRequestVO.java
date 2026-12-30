package egovframework.let.groupware.community.works.domain.model;

import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorksChartSaveRequestVO {
    private List<WorksChartVO> items = new ArrayList<>();
}
