package egovframework.let.groupware.schedule.domain.model;

import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ScheduleVO {
    private Long scheduleId;
    private String scopeCode;
    private String title;
    private String scheduleDate;
    private String startTime;
    private String endTime;
    private String place;
    private String content;
    private Long createdBy;
    private String createdByName;
    private boolean editable;
    private List<ScheduleShareVO> shares = new ArrayList<>();
}
