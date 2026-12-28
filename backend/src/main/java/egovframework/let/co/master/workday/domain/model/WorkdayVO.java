package egovframework.let.co.master.workday.domain.model;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "업무일")
@Getter
@Setter
public class WorkdayVO {

    @Schema(description = "날짜(yyyy-MM-dd)")
    private String workdayDate;

    @Schema(description = "유형(공통코드 WORKDAY_TYPE)")
    private String dayType;

    @Schema(description = "휴일명")
    private String dayName;

    @Schema(description = "메모")
    private String memo;

    @Schema(description = "출처", allowableValues = { "API", "PATTERN", "MANUAL" })
    private String source;
}
