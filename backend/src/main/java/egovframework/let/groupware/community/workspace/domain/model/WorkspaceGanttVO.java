package egovframework.let.groupware.community.workspace.domain.model;

import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkspaceGanttVO {
    private List<WorkspaceGanttItemVO> items;
    /** 시작일·종료일이 모두 비어 있는 글 수. */
    private long undated;
    /** 한도를 넘어 일부만 담았는지. */
    private boolean truncated;
}
