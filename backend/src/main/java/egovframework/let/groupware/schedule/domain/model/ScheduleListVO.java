package egovframework.let.groupware.schedule.domain.model;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class ScheduleListVO {
    private final boolean canManageCompany;
    private final List<ScheduleVO> schedules;
}
