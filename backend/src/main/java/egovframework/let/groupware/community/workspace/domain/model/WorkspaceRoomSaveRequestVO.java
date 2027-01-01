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
    @Schema(description = "기본 보기(kanban/feed/list/file/grid/gantt)")
    private String defaultView;
    @Schema(description = "방 색상(#rrggbb). 비우면 기본")
    private String color;
    @Schema(description = "조회 시점의 방 수정 시각(동시 저장 검사용, 응답값 그대로)")
    private String updatedAt;
    @Schema(description = "칸반 컬럼 목록")
    private List<WorkspaceColumnVO> columns;
    @Schema(description = "권한 그룹 목록")
    private List<WorkspaceGroupVO> groups;
    @Schema(description = "항목 목록. 생략하면 항목과 아래 지정을 바꾸지 않는다")
    private List<WorkspaceFieldVO> fields;
    @Schema(description = "담당자 항목의 fields 위치")
    private Integer assigneeFieldIndex;
    @Schema(description = "시작일 항목의 fields 위치")
    private Integer startFieldIndex;
    @Schema(description = "종료일 항목의 fields 위치")
    private Integer endFieldIndex;
    @Schema(description = "진행률 항목의 fields 위치")
    private Integer progressFieldIndex;
    @Schema(description = "글 등록·변경 알림 사용. 생략하면 바꾸지 않는다")
    private Boolean notify;
}
