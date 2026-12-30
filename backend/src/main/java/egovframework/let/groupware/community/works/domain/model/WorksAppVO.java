package egovframework.let.groupware.community.works.domain.model;

import java.util.ArrayList;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnore;

import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGroupVO;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorksAppVO {
    private Long appId;
    private String name;
    private String myLevel;
    private String updatedAt;
    @JsonIgnore
    private Integer levelRank;
    private List<WorksColumnVO> columns = new ArrayList<>();
    private List<WorkspaceGroupVO> groups = new ArrayList<>();
}
