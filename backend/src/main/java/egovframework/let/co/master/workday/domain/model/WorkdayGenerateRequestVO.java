package egovframework.let.co.master.workday.domain.model;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "연간 업무일 생성 요청")
@Getter
@Setter
public class WorkdayGenerateRequestVO {

    private Integer year;

    @Schema(description = "휴무 요일(0=일 ~ 6=토)")
    private List<Integer> weeklyOffDays;

    private boolean includePublicHolidays;

    @Schema(description = "기존 연도 덮어쓰기. 직접 수정한 날짜와 메모도 초기화한다")
    private boolean overwrite;
}
