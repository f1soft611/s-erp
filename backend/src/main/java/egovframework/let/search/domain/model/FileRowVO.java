package egovframework.let.search.domain.model;

import java.util.Date;

/**
 * 통합검색 파일 한 행. 저장 위치(object_key, 버킷, 경로)는 담지 않는다.
 * <p>
 * {@code parentType}/{@code parentId} 는 부모 문서다. 댓글 첨부({@code *_COMMENT})는 owner_id 가 댓글 ID 이므로
 * tb_common_comment 의 owner_type/owner_id 로 환원한 값이며, 댓글을 찾지 못하면 null 이다.
 * {@code parentNo} 는 부모 문서가 열람 가능할 때만 채워진다.
 * @author S-ERP
 * @since 2026.12.16
 */
public class FileRowVO {
    private Long fileId;
    private String fileName;
    private String ownerType;
    private Long ownerId;
    private String uploadedBy;
    private Date createdAt;
    private String parentType;
    private Long parentId;
    private boolean parentVisible;
    private String parentNo;

    public Long getFileId() {
        return fileId;
    }

    public void setFileId(Long fileId) {
        this.fileId = fileId;
    }

    public String getFileName() {
        return fileName;
    }

    public void setFileName(String fileName) {
        this.fileName = fileName;
    }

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

    /** 업로더 로그인 코드. 응답에는 노출하지 않는다. */
    public String getUploadedBy() {
        return uploadedBy;
    }

    public void setUploadedBy(String uploadedBy) {
        this.uploadedBy = uploadedBy;
    }

    public Date getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Date createdAt) {
        this.createdAt = createdAt;
    }

    public String getParentType() {
        return parentType;
    }

    public void setParentType(String parentType) {
        this.parentType = parentType;
    }

    public Long getParentId() {
        return parentId;
    }

    public void setParentId(Long parentId) {
        this.parentId = parentId;
    }

    /** 부모 문서를 사용자가 열람할 수 있는지((b) 조건). */
    public boolean isParentVisible() {
        return parentVisible;
    }

    public void setParentVisible(boolean parentVisible) {
        this.parentVisible = parentVisible;
    }

    public String getParentNo() {
        return parentNo;
    }

    public void setParentNo(String parentNo) {
        this.parentNo = parentNo;
    }
}
