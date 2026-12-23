package egovframework.let.search.domain.model;

/** 검색어가 일치한 댓글(부모 문서당 최신 1건). text 는 HTML 태그를 제거한 본문이다. */
public class CommentMatchVO {
    private String ownerType;
    private Long ownerId;
    private String text;

    public String getOwnerType() {
        return ownerType;
    }

    public void setOwnerType(String ownerType) {
        this.ownerType = ownerType;
    }

    public Long getOwnerId() {
        return ownerId;
    }

    public void setOwnerId(Long ownerId) {
        this.ownerId = ownerId;
    }

    public String getText() {
        return text;
    }

    public void setText(String text) {
        this.text = text;
    }
}
