package egovframework.let.groupware.community.workspace.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 간트 한 줄. 날짜는 YYYY-MM-DD 글자다. */
@Getter
@Setter
public class WorkspaceGanttItemVO {
    private Long postId;
    private String title;
    private Long columnId;
    private String startDate;
    private String endDate;
    private String progress;
    private String assigneeName;
    private String assigneePosition;
    private String assigneeImage;
}
