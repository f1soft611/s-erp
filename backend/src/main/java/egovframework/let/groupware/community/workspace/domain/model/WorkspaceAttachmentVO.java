package egovframework.let.groupware.community.workspace.domain.model;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkspaceAttachmentVO {
    private Long fileId;
    private String name;
    private Long size;
    private String type;
    private String downloadUrl;
}
