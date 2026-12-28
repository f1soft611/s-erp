package egovframework.let.co.master.workday.domain.model;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "업무일 일괄 저장 요청")
@Getter
@Setter
public class WorkdaySaveRequestVO {

    private List<WorkdayVO> items;
}
