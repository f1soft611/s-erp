package egovframework.let.groupware.schedule.domain.model;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class ScheduleListVO {
    /** 조회한 사용자. 화면에서 작성자 여부와 본인 공유를 가린다. */
    private final long userId;
    private final boolean canManageCompany;
    private final List<ScheduleVO> schedules;
}
