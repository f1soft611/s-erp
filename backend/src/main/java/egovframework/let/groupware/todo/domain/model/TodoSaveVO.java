package egovframework.let.groupware.todo.domain.model;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "할 일 등록·수정 입력")
public class TodoSaveVO {
    @Schema(description = "제목(1~300자)")
    private String title;
    @Schema(description = "설명(4000자 이하)")
    private String description;
    @Schema(description = "기한 yyyy-MM-dd")
    private String dueDate;
    @Schema(description = "일정에 표시(기한이 있어야 한다). 수정에서 생략하면 유지")
    private Boolean showSchedule;
    @Schema(description = "반복 DAILY/WEEKDAY/WEEKLY/MONTHLY, NONE은 해제. 기한이 있는 상위 항목만. 수정에서 생략하면 유지")
    private String repeatType;
    @Schema(hidden = true, description = "서버가 정하는 매월 기준일")
    private Integer repeatDay;
    @Schema(description = "알림 SAME_DAY/DAY_BEFORE, NONE은 해제. 수정에서 생략하면 유지")
    private String remindType;
    @Schema(description = "알림 시각 HH:mm, 기본 09:00")
    private String remindTime;
    @Schema(hidden = true, description = "서버가 정하는 알림 시각")
    private String remindAt;
    @Schema(description = "우선순위 1~4, 기본 4")
    private Integer priority;
    @Schema(description = "목록 ID, 없으면 기본함")
    private Long listId;
    @Schema(description = "상위 할 일 ID(등록 때만)")
    private Long parentTodoId;
    @Schema(description = "라벨 ID 목록")
    private List<Long> labelIds;
    @Schema(description = "새로 만들 목록 이름")
    private String newListName;
    @Schema(description = "새로 만들 라벨 이름")
    private List<String> newLabelNames;
}
