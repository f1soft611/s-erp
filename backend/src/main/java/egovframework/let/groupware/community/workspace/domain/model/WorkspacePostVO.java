package egovframework.let.groupware.community.workspace.domain.model;

import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkspacePostVO {
    private Long postId;
    private Long roomId;
    private String title;
    private String body;
    private Long columnId;
    private String writerId;
    private String writerName;
    private String writerProfileImage;
    private String createdAt;
    private String updatedAt;
    /** 커서 계산용 마이크로초 단위 작성 시각. 응답에는 내보내지 않는다. */
    @com.fasterxml.jackson.annotation.JsonIgnore
    private String createdAtCursor;
    private List<WorkspaceAttachmentVO> attachments = new ArrayList<>();
    private List<WorkspaceCommentVO> comments = new ArrayList<>();
}
