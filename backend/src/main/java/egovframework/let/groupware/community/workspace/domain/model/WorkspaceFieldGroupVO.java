package egovframework.let.groupware.community.workspace.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 칸반을 항목으로 묶을 때의 칸. value 가 빈 문자열이면 미지정. */
@Getter
@Setter
public class WorkspaceFieldGroupVO {
    private String value;
    private String label;
    private String profileImage;
    private long totalCount;
}
