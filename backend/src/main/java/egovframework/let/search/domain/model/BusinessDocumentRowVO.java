package egovframework.let.search.domain.model;

import java.util.Date;

/**
 * 통합검색 업무 문서 한 행.
 * <p>
 * {@code createdAt} 은 실제 작성일시가 아니라 정렬 기준인 GREATEST(created_at, updated_at),
 * 즉 "작성/수정일시 중 최신 시각"을 담는다.
 * @author S-ERP
 * @since 2026.12.16
 */
public class BusinessDocumentRowVO {
    private String docType;
    private Long docId;
    private String docNo;
    private String partnerName;
    private String remark;
    private Date createdAt;
    /** 댓글 발췌를 보여 줄 수 있는지. 협업글은 현재 방 구성원일 때만 true. */
    private boolean commentVisible;

    public boolean isCommentVisible() {
        return commentVisible;
    }

    public void setCommentVisible(boolean commentVisible) {
        this.commentVisible = commentVisible;
    }

    public String getDocType() {
        return docType;
    }

    public void setDocType(String docType) {
        this.docType = docType;
    }

    public Long getDocId() {
        return docId;
    }

    public void setDocId(Long docId) {
        this.docId = docId;
    }

    public String getDocNo() {
        return docNo;
    }

    public void setDocNo(String docNo) {
        this.docNo = docNo;
    }

    public String getPartnerName() {
        return partnerName;
    }

    public void setPartnerName(String partnerName) {
        this.partnerName = partnerName;
    }

    public String getRemark() {
        return remark;
    }

    public void setRemark(String remark) {
        this.remark = remark;
    }

    /** 정렬 기준 시각(GREATEST(created_at, updated_at)). */
    public Date getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Date createdAt) {
        this.createdAt = createdAt;
    }
}
