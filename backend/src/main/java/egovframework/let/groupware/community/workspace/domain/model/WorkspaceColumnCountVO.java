package egovframework.let.groupware.community.workspace.domain.model;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "협업방 컬럼별 글 건수")
public class WorkspaceColumnCountVO {
    @Schema(description = "컬럼 ID")
    private Long columnId;
    @Schema(description = "컬럼의 전체 글 건수")
    private Long totalCount;
}
