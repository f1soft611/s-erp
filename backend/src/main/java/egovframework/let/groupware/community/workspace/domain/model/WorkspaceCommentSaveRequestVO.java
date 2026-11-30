package egovframework.let.groupware.community.workspace.domain.model;

import java.util.ArrayList;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "협업공간 댓글 저장 요청 모델")
public class WorkspaceCommentSaveRequestVO {
    @Schema(description = "부모 댓글 ID(답글일 때)")
    private Long parentCommentId;
    @Schema(description = "댓글 본문 HTML")
    private String body;
    @Schema(description = "저장 후 첨부 업로드 예정 여부(본문 없이 첨부만 있는 댓글 허용)")
    private boolean hasAttachments;
    @Schema(description = "멘션한 사용자 ID 목록(방을 읽을 수 있는 사용자만)")
    private List<Long> mentionedUserIds = new ArrayList<>();
    @Schema(description = "전체 멘션 여부")
    private boolean mentionAll;
}
