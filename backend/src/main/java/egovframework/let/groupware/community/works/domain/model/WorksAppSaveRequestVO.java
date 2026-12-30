package egovframework.let.groupware.community.works.domain.model;

import java.util.ArrayList;
import java.util.List;

import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGroupVO;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorksAppSaveRequestVO {
    private String name;
    private String updatedAt;
    private boolean notify;
    /** columns 배열에서의 위치(새 컬럼은 아직 ID가 없다). */
    private Integer assigneeColumnIndex;
    private List<WorksColumnVO> columns = new ArrayList<>();
    private List<WorkspaceGroupVO> groups = new ArrayList<>();
}
