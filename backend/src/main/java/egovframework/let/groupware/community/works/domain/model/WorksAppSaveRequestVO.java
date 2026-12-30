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
    private List<WorksColumnVO> columns = new ArrayList<>();
    private List<WorkspaceGroupVO> groups = new ArrayList<>();
}
