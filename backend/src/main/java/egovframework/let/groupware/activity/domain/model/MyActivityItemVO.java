package egovframework.let.groupware.activity.domain.model;

import java.io.Serializable;
import java.util.Date;

import com.fasterxml.jackson.annotation.JsonIgnore;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "내 활동 항목")
public class MyActivityItemVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "종류(CHANGE/COMMENT/APPROVAL/REACTION)")
    private String kind;
    private int sourceOrder;
    private Long sourceId;
    @Schema(description = "행동 코드(CREATE/UPDATE/DELETE, 결재 상태, LIKE/BOOKMARK)")
    private String actionCd;
    private String moduleCd;
    @Schema(description = "ChangeDoc 이름")
    private String docType;
    private String docTypeLabel;
    private Long docId;
    private String docNo;
    @Schema(description = "댓글 본문 발췌(80자)", nullable = true)
    private String excerpt;
    private Date occurredAt;
    private String occurredKey;
    @Schema(description = "문서 종류의 메뉴 읽기 권한이 있고 삭제 기록이 아니면 true")
    private boolean canOpen;

    public String getKind() { return kind; }
    public void setKind(String kind) { this.kind = kind; }
    @JsonIgnore
    public int getSourceOrder() { return sourceOrder; }
    public void setSourceOrder(int sourceOrder) { this.sourceOrder = sourceOrder; }
    public Long getSourceId() { return sourceId; }
    public void setSourceId(Long sourceId) { this.sourceId = sourceId; }
    public String getActionCd() { return actionCd; }
    public void setActionCd(String actionCd) { this.actionCd = actionCd; }
    public String getModuleCd() { return moduleCd; }
    public void setModuleCd(String moduleCd) { this.moduleCd = moduleCd; }
    public String getDocType() { return docType; }
    public void setDocType(String docType) { this.docType = docType; }
    public String getDocTypeLabel() { return docTypeLabel; }
    public void setDocTypeLabel(String docTypeLabel) { this.docTypeLabel = docTypeLabel; }
    public Long getDocId() { return docId; }
    public void setDocId(Long docId) { this.docId = docId; }
    public String getDocNo() { return docNo; }
    public void setDocNo(String docNo) { this.docNo = docNo; }
    public String getExcerpt() { return excerpt; }
    public void setExcerpt(String excerpt) { this.excerpt = excerpt; }
    public Date getOccurredAt() { return occurredAt; }
    public void setOccurredAt(Date occurredAt) { this.occurredAt = occurredAt; }
    @JsonIgnore
    public String getOccurredKey() { return occurredKey; }
    public void setOccurredKey(String occurredKey) { this.occurredKey = occurredKey; }
    public boolean isCanOpen() { return canOpen; }
    public void setCanOpen(boolean canOpen) { this.canOpen = canOpen; }
}
