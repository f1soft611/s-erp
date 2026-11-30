package egovframework.let.groupware.community.workspace.domain.model;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "협업방 댓글 위치(알림에서 글 상세를 열 때 사용)")
public class WorkspaceCommentLocationVO {
    @Schema(description = "방 ID")
    private Long roomId;
    @Schema(description = "글 ID")
    private Long postId;
}
