package egovframework.com.common.service;

/**
 * 댓글이 속한 대상(ownerType/ownerId)과 댓글 유형.
 * @author S-ERP
 * @since 2026.12.02
 * @version 1.0
 */
public class CommentOwnerRef {

    private final String ownerType;
    private final Long ownerId;
    private final String commentType;
    private final String writerId;

    public CommentOwnerRef(String ownerType, Long ownerId, String commentType) {
        this(ownerType, ownerId, commentType, null);
    }

    public CommentOwnerRef(String ownerType, Long ownerId, String commentType, String writerId) {
        this.ownerType = ownerType;
        this.ownerId = ownerId;
        this.commentType = commentType;
        this.writerId = writerId;
    }

    public String getOwnerType() { return ownerType; }
    public Long getOwnerId() { return ownerId; }
    public String getCommentType() { return commentType; }
    public String getWriterId() { return writerId; }
}
