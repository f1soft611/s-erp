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
    /** USER(사용자 댓글) 또는 SYSTEM(변경 이력 시스템 댓글). 시스템 댓글은 수정·삭제·댓글 수 대상이 아니다. */
    private String commentType;
    /** 시스템 댓글 종류(DOC_CREATED/DOC_UPDATED/DOC_DELETED) */
    private String eventType;
    private List<WorkspaceAttachmentVO> attachments = new ArrayList<>();
    private List<WorkspaceCommentVO> replies = new ArrayList<>();
}
