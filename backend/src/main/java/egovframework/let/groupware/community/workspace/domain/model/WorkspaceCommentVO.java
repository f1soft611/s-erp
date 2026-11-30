package egovframework.let.groupware.community.workspace.domain.model;

import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkspaceCommentVO {
    private Long commentId;
    private Long postId;
    private Long parentCommentId;
    private String writerId;
    private String writerName;
    private String writerProfileImage;
    private String body;
    private String createdAt;
    private boolean deleted;
    private List<WorkspaceAttachmentVO> attachments = new ArrayList<>();
    private List<WorkspaceCommentVO> replies = new ArrayList<>();
}
