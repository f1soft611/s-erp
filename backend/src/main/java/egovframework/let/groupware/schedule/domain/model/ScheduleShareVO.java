package egovframework.let.groupware.schedule.domain.model;


import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ScheduleShareVO {
    private Long scheduleId;
    private Long userId;
    private String userNm;
    private String departmentNm;
}
