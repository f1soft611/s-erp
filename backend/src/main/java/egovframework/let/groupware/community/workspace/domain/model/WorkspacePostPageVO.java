package egovframework.let.groupware.community.workspace.domain.model;

import java.util.ArrayList;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "협업방 글 목록 한 페이지")
public class WorkspacePostPageVO {
    @Schema(description = "글 목록(최신순)")
    private List<WorkspacePostVO> items = new ArrayList<>();
    @Schema(description = "다음 페이지 커서. 마지막 페이지면 null")
    private String nextCursor;
    @Schema(description = "조건(방 또는 컬럼)에 맞는 전체 글 건수")
    private long totalCount;
    @Schema(description = "방 전체 컬럼별 건수. 컬럼 조건·커서 없는 첫 조회에서만 채운다")
    private List<WorkspaceColumnCountVO> columnCounts = new ArrayList<>();
}
