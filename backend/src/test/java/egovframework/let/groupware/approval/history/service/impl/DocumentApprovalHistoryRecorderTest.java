package egovframework.let.groupware.approval.history.service.impl;

import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import java.util.Collections;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.approval.domain.model.DocumentApprovalHistoryVO;
import egovframework.let.groupware.approval.domain.model.DocumentApprovalLineVO;
import egovframework.let.groupware.approval.domain.repository.DocumentApprovalDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

class DocumentApprovalHistoryRecorderTest {
    private final DocumentApprovalDAO dao = mock(DocumentApprovalDAO.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private final DocumentApprovalHistoryRecorder recorder = new DocumentApprovalHistoryRecorder(dao, history);
    private final LoginVO user = new LoginVO();

    DocumentApprovalHistoryRecorderTest() {
        user.setTenantId(71L);
        user.setId("hong");
    }

    private DocumentApprovalHistoryVO main(String title, String status) {
        DocumentApprovalHistoryVO vo = new DocumentApprovalHistoryVO();
        vo.setElectronicApprovalId(9L);
        vo.setDocumentNo("EA-20261214-0001");
        vo.setTitle(title);
        vo.setDocumentStatus(status);
        return vo;
    }

    @Test
    void snapshotCombinesTheHeaderWithItsApprovalLinesAndScopesByTenant() throws Exception {
        DocumentApprovalHistoryVO header = main("제목", "DRAFT");
        DocumentApprovalLineVO line = new DocumentApprovalLineVO();
        line.setParticipantName("김결재");
        when(dao.selectDocumentApprovalHistoryMain(anyMap())).thenReturn(header);
        when(dao.selectDocumentApprovalHistoryLines(anyMap())).thenReturn(Collections.singletonList(line));

        DocumentApprovalHistoryVO snapshot = recorder.snapshot(user, 9L);

        assertThat(snapshot).isSameAs(header);
        assertThat(snapshot.getApprovalLines()).containsExactly(line);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectDocumentApprovalHistoryMain(captor.capture());
        assertThat(captor.getValue()).containsEntry("tenantId", 71L).containsEntry("electronicApprovalId", 9L);
    }

    @Test
    void createdRecordsTheStoredDocumentWithItsNumber() throws Exception {
        DocumentApprovalHistoryVO stored = main("제목", "DRAFT");
        when(dao.selectDocumentApprovalHistoryMain(anyMap())).thenReturn(stored);
        when(dao.selectDocumentApprovalHistoryLines(anyMap())).thenReturn(Collections.<DocumentApprovalLineVO>emptyList());

        recorder.created(user, 9L);

        verify(history).recordCreate(eq(ChangeDoc.APPROVAL_DOCUMENT), eq(71L), eq("hong"), eq(9L),
                eq("EA-20261214-0001"), same(stored));
    }

    @Test
    void updatedRecordsBeforeAndTheCurrentDocument() throws Exception {
        DocumentApprovalHistoryVO before = main("이전", "DRAFT");
        DocumentApprovalHistoryVO after = main("이전", "PENDING");
        when(dao.selectDocumentApprovalHistoryMain(anyMap())).thenReturn(after);
        when(dao.selectDocumentApprovalHistoryLines(anyMap())).thenReturn(Arrays.<DocumentApprovalLineVO>asList());

        recorder.updated(user, 9L, before);

        verify(history).recordUpdate(eq(ChangeDoc.APPROVAL_DOCUMENT), eq(71L), eq("hong"), eq(9L),
                eq("EA-20261214-0001"), same(before), same(after));
    }

    @Test
    void deletedRecordsTheDocumentThatWasRemoved() throws Exception {
        DocumentApprovalHistoryVO before = main("삭제", "DRAFT");

        recorder.deleted(user, 9L, before);

        verify(history).recordDelete(eq(ChangeDoc.APPROVAL_DOCUMENT), eq(71L), eq("hong"), eq(9L),
                eq("EA-20261214-0001"), same(before));
    }

    @Test
    void missingSnapshotsAreSkippedWithoutFailingTheBusinessFlow() throws Exception {
        when(dao.selectDocumentApprovalHistoryMain(anyMap())).thenReturn(null);

        recorder.created(user, 9L);
        recorder.updated(user, 9L, null);
        recorder.deleted(user, 9L, null);

        verifyNoInteractions(history);
        verify(dao, never()).selectDocumentApprovalHistoryLines(anyMap());
    }
}
