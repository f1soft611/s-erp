package egovframework.let.groupware.approval.history.service.impl;

import java.util.HashMap;
import java.util.Map;

import org.springframework.stereotype.Component;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.approval.domain.model.DocumentApprovalHistoryVO;
import egovframework.let.groupware.approval.domain.repository.DocumentApprovalDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/**
 * 전자결재 문서(문서작성) 변경 이력 기록 도우미. 업무 서비스의 트랜잭션 메서드 안에서 호출한다.
 * 문서 스냅샷은 헤더와 결재선 요약이며, 이력 서비스가 실패해도 업무에는 영향이 없다(저장 시 savepoint 격리).
 * 결재 진행(상신·승인·반려·회수)은 문서 자체의 시스템 이벤트 댓글이 따로 있어 이력에는 상태 변경으로만 남긴다.
 */
@Component("documentApprovalHistoryRecorder")
public class DocumentApprovalHistoryRecorder {

    private final DocumentApprovalDAO documentApprovalDAO;
    private final SystemChangeHistoryService changeHistory;

    public DocumentApprovalHistoryRecorder(DocumentApprovalDAO documentApprovalDAO,
            SystemChangeHistoryService changeHistory) {
        this.documentApprovalDAO = documentApprovalDAO;
        this.changeHistory = changeHistory;
    }

    /** 현재 문서(헤더+결재선). 없거나 삭제된 문서는 null. */
    public DocumentApprovalHistoryVO snapshot(LoginVO user, Long electronicApprovalId) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", user.getTenantId());
        params.put("electronicApprovalId", electronicApprovalId);
        DocumentApprovalHistoryVO header = documentApprovalDAO.selectDocumentApprovalHistoryMain(params);
        if (header == null) {
            return null;
        }
        header.setApprovalLines(documentApprovalDAO.selectDocumentApprovalHistoryLines(params));
        return header;
    }

    public void created(LoginVO user, Long electronicApprovalId) throws Exception {
        DocumentApprovalHistoryVO after = snapshot(user, electronicApprovalId);
        if (after != null) {
            changeHistory.recordCreate(ChangeDoc.APPROVAL_DOCUMENT, user.getTenantId(), user.getId(),
                    electronicApprovalId, after.getDocumentNo(), after);
        }
    }

    public void updated(LoginVO user, Long electronicApprovalId, DocumentApprovalHistoryVO before) throws Exception {
        if (before == null) {
            return;
        }
        DocumentApprovalHistoryVO after = snapshot(user, electronicApprovalId);
        if (after != null) {
            changeHistory.recordUpdate(ChangeDoc.APPROVAL_DOCUMENT, user.getTenantId(), user.getId(),
                    electronicApprovalId, before.getDocumentNo(), before, after);
        }
    }

    public void deleted(LoginVO user, Long electronicApprovalId, DocumentApprovalHistoryVO before) {
        if (before != null) {
            changeHistory.recordDelete(ChangeDoc.APPROVAL_DOCUMENT, user.getTenantId(), user.getId(),
                    electronicApprovalId, before.getDocumentNo(), before);
        }
    }
}
