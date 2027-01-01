package egovframework.let.groupware.community.workspace.domain.model;

import lombok.Data;

/** 관심 대상 하나. type 은 ROOM(협업방) 또는 APP(업무 표). */
@Data
public class WorkspaceFavoriteVO {
    private String type;
    private Long id;
}
