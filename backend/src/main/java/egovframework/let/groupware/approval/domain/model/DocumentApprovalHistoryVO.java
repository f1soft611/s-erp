package egovframework.let.groupware.approval.domain.model;

import java.util.ArrayList;
import java.util.Date;
import java.util.List;

/**
 * 전자결재 문서 변경 이력 스냅샷. 본문 HTML/JSON·조회수는 담지 않고, 본문 변경은 {@code contentsText}로만 감지한다.
 */
public class DocumentApprovalHistoryVO {

    private Long electronicApprovalId;
    private String documentNo;
    private String documentType;
    private String documentStatus;
    private String title;
    private Long draftingWorkCategoryId;
    private String drafterId;
    private String drafterName;
    private String contentsText;
    private Date submittedAt;
    private List<DocumentApprovalLineVO> approvalLines = new ArrayList<DocumentApprovalLineVO>();

    public Long getElectronicApprovalId() { return electronicApprovalId; }
    public void setElectronicApprovalId(Long electronicApprovalId) { this.electronicApprovalId = electronicApprovalId; }
    public String getDocumentNo() { return documentNo; }
    public void setDocumentNo(String documentNo) { this.documentNo = documentNo; }
    public String getDocumentType() { return documentType; }
    public void setDocumentType(String documentType) { this.documentType = documentType; }
    public String getDocumentStatus() { return documentStatus; }
    public void setDocumentStatus(String documentStatus) { this.documentStatus = documentStatus; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public Long getDraftingWorkCategoryId() { return draftingWorkCategoryId; }
    public void setDraftingWorkCategoryId(Long draftingWorkCategoryId) { this.draftingWorkCategoryId = draftingWorkCategoryId; }
    public String getDrafterId() { return drafterId; }
    public void setDrafterId(String drafterId) { this.drafterId = drafterId; }
    public String getDrafterName() { return drafterName; }
    public void setDrafterName(String drafterName) { this.drafterName = drafterName; }
    public String getContentsText() { return contentsText; }
    public void setContentsText(String contentsText) { this.contentsText = contentsText; }
    public Date getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(Date submittedAt) { this.submittedAt = submittedAt; }
    public List<DocumentApprovalLineVO> getApprovalLines() { return approvalLines; }
    public void setApprovalLines(List<DocumentApprovalLineVO> approvalLines) { this.approvalLines = approvalLines; }
}
