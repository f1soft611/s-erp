package egovframework.let.groupware.community.workspace.domain.model;

import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkspaceRoomVO {
    private Long roomId;
    private String name;
    private String defaultView;
    private String myLevel;
    private String updatedAt;
    private List<WorkspaceColumnVO> columns = new ArrayList<>();
    private List<WorkspaceGroupVO> groups = new ArrayList<>();
}
