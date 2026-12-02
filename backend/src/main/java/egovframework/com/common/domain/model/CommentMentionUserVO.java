package egovframework.com.common.domain.model;

import java.io.Serializable;

import com.fasterxml.jackson.annotation.JsonIgnore;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "댓글 멘션 후보 사용자")
public class CommentMentionUserVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "사용자 ID")
    private Long userId;
    @Schema(description = "사용자명")
    private String userNm;
    @Schema(description = "부서명", nullable = true)
    private String departmentNm;
    @Schema(hidden = true)
    private boolean self;

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getUserNm() { return userNm; }
    public void setUserNm(String userNm) { this.userNm = userNm; }
    public String getDepartmentNm() { return departmentNm; }
    public void setDepartmentNm(String departmentNm) { this.departmentNm = departmentNm; }
    @JsonIgnore
    public boolean isSelf() { return self; }
    public void setSelf(boolean self) { this.self = self; }
}
