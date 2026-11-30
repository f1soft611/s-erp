package egovframework.let.groupware.community.workspace.domain.model;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkspaceUserVO {
    private Long userId;
    private Long departmentId;
    private String loginCode;
    private String userName;
}
