package egovframework.let.groupware.community.workspace.domain.model;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkspaceColumnVO {
    private Long columnId;
    private String name;
    private String color;
    private Integer sortOrder;
}
