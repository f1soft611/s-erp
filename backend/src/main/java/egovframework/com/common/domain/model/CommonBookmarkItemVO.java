package egovframework.com.common.domain.model;

import java.io.Serializable;
import java.util.Date;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "내 북마크 목록 항목")
public class CommonBookmarkItemVO implements Serializable {
    private static final long serialVersionUID = 1L;

    private Long reactionId;
    @Schema(description = "대상 종류(DOCUMENT/NOTICE/WORKSPACE_POST)")
    private String targetType;
    private Long targetId;
    @Schema(description = "제목. 삭제되었거나 열람 권한이 없으면 null", nullable = true)
    private String title;
    @Schema(description = "원본이 있고 열람할 수 있으면 true")
    private boolean available;
    @Schema(description = "북마크한 시각")
    private Date createdAt;

    public Long getReactionId() { return reactionId; }
    public void setReactionId(Long reactionId) { this.reactionId = reactionId; }
    public String getTargetType() { return targetType; }
    public void setTargetType(String targetType) { this.targetType = targetType; }
    public Long getTargetId() { return targetId; }
    public void setTargetId(Long targetId) { this.targetId = targetId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public boolean isAvailable() { return available; }
    public void setAvailable(boolean available) { this.available = available; }
    public Date getCreatedAt() { return createdAt; }
    public void setCreatedAt(Date createdAt) { this.createdAt = createdAt; }
}
