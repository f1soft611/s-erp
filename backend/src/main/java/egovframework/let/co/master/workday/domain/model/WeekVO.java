package egovframework.let.co.master.workday.domain.model;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "업무 주차(ISO 8601)")
@Getter
@Setter
public class WeekVO {

    private int year;
    private int week;

    @Schema(description = "시작일(월요일)")
    private String fromDate;

    @Schema(description = "종료일(일요일)")
    private String toDate;
}
