package egovframework.let.groupware.community.workspace.domain.model;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "협업방 저장(생성·설정) 요청 모델")
public class WorkspaceRoomSaveRequestVO {
    @Schema(description = "방 이름")
    private String name;
    @Schema(description = "기본 보기(kanban/feed/list/file)")
    private String defaultView;
    @Schema(description = "조회 시점의 방 수정 시각(동시 저장 검사용, 응답값 그대로)")
    private String updatedAt;
    @Schema(description = "칸반 컬럼 목록")
    private List<WorkspaceColumnVO> columns;
    @Schema(description = "권한 그룹 목록")
    private List<WorkspaceGroupVO> groups;
}
