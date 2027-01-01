package egovframework.let.groupware.community.workspace.domain.model;

import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

/** 표 보기의 일괄 저장. 수정·삭제 행은 postId 와 조회 시점의 updatedAt 을 담는다. */
@Getter
@Setter
public class WorkspaceSheetSaveRequestVO {
    private List<WorkspacePostSaveRequestVO> created = new ArrayList<>();
    private List<WorkspacePostSaveRequestVO> updated = new ArrayList<>();
    private List<WorkspacePostSaveRequestVO> deleted = new ArrayList<>();
}
