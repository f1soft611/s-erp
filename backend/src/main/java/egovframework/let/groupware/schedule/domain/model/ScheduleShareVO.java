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
    /** 프로필 사진, 없으면 사원 사진(데이터 URL). */
    private String photoImage;
}
