package egovframework.let.groupware.community.workspace.domain.model;

import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkspaceGroupVO {
    private Long groupId;
    private String name;
    private String level;
    private List<WorkspaceMemberVO> members = new ArrayList<>();
}
