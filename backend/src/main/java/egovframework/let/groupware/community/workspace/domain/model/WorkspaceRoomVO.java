package egovframework.let.groupware.community.workspace.domain.model;

import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkspaceRoomVO {
    private Long roomId;
    private String name;
    private String defaultView;
    /** 방 색상(#rrggbb). 없으면 기본 모양. */
    private String color;
    private String myLevel;
    private String updatedAt;
    private List<WorkspaceColumnVO> columns = new ArrayList<>();
    private List<WorkspaceGroupVO> groups = new ArrayList<>();
    private List<WorkspaceFieldVO> fields = new ArrayList<>();
    private Long assigneeFieldId;
    private Long startFieldId;
    private Long endFieldId;
    private Long progressFieldId;
    /** 글 등록·변경 알림 사용. */
    private boolean notify;
}
