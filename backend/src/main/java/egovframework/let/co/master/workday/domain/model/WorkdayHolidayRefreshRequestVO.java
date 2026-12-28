package egovframework.let.co.master.workday.domain.model;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "공휴일 다시 반영 요청")
@Getter
@Setter
public class WorkdayHolidayRefreshRequestVO {

    private Integer year;
}
