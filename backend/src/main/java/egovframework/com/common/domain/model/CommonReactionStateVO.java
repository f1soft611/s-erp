package egovframework.com.common.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "대상별 좋아요 수와 내 좋아요·북마크 상태")
public class CommonReactionStateVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "대상 종류(DOCUMENT/NOTICE/WORKSPACE_POST)")
    private String targetType;
    @Schema(description = "대상 ID")
    private Long targetId;
    @Schema(description = "좋아요 수(전체 사용자)")
    private int likeCount;
    @Schema(description = "내 좋아요 여부")
    private boolean liked;
    @Schema(description = "내 북마크 여부")
    private boolean bookmarked;

    public String getTargetType() { return targetType; }
    public void setTargetType(String targetType) { this.targetType = targetType; }
    public Long getTargetId() { return targetId; }
    public void setTargetId(Long targetId) { this.targetId = targetId; }
    public int getLikeCount() { return likeCount; }
    public void setLikeCount(int likeCount) { this.likeCount = likeCount; }
    public boolean isLiked() { return liked; }
    public void setLiked(boolean liked) { this.liked = liked; }
    public boolean isBookmarked() { return bookmarked; }
    public void setBookmarked(boolean bookmarked) { this.bookmarked = bookmarked; }
}
