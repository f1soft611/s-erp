package egovframework.let.groupware.community.notice.service;

import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;

import egovframework.com.common.service.CommonCommentService;
import egovframework.com.common.service.CommonFileService;
import egovframework.let.groupware.community.notice.domain.model.NoticeBoardPostSaveRequestVO;
import egovframework.let.groupware.community.notice.domain.model.NoticeBoardPostVO;
import egovframework.let.groupware.community.notice.domain.repository.NoticeBoardDAO;
import egovframework.let.groupware.community.notice.service.impl.NoticeBoardServiceImpl;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator.DocType;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

class NoticeBoardServiceHistoryTest {
    private final NoticeBoardDAO dao = mock(NoticeBoardDAO.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private final GroupwareDocumentNoGenerator docNos = mock(GroupwareDocumentNoGenerator.class);
    private final NoticeBoardServiceImpl service = new NoticeBoardServiceImpl(
            dao, mock(CommonFileService.class), mock(CommonCommentService.class), null, null, docNos, history);

    private static NoticeBoardPostVO post(String title) {
        NoticeBoardPostVO vo = new NoticeBoardPostVO();
        vo.setPostId(42L);
        vo.setTitle(title);
        vo.setDocNo("NT-20261214-0001");
        return vo;
    }

    private static NoticeBoardPostSaveRequestVO payload() {
        NoticeBoardPostSaveRequestVO request = new NoticeBoardPostSaveRequestVO();
        request.setTitle("제목");
        request.setNoticeGubunCode("GENERAL");
        request.setContentsHtml("<p>본문</p>");
        return request;
    }

    @Test
    void createRecordsTheStoredNoticeWithItsDocumentNumber() throws Exception {
        NoticeBoardPostVO stored = post("제목");
        when(docNos.issue(DocType.NOTICE, 7L)).thenReturn("NT-20261214-0001");
        when(dao.insertNoticePost(anyMap())).thenReturn(42L);
        when(dao.selectNoticePostById(anyMap())).thenReturn(stored);

        service.createPost(7L, payload(), "writer", "작성자");

        verify(history).recordCreate(eq(ChangeDoc.NOTICE), eq(7L), eq("writer"), eq(42L),
                eq("NT-20261214-0001"), same(stored));
    }

    @Test
    void updateRecordsTheNoticeBeforeAndAfter() throws Exception {
        NoticeBoardPostVO before = post("이전");
        NoticeBoardPostVO after = post("이후");
        when(dao.selectNoticePostById(anyMap())).thenReturn(before, after);

        service.updatePost(7L, 42L, payload(), "writer", "작성자");

        verify(history).recordUpdate(eq(ChangeDoc.NOTICE), eq(7L), eq("writer"), eq(42L),
                eq("NT-20261214-0001"), same(before), same(after));
    }

    @Test
    void pinToggleIsRecordedAsAnUpdate() throws Exception {
        NoticeBoardPostVO before = post("제목");
        NoticeBoardPostVO after = post("제목");
        after.setIsPinned("Y");
        when(dao.selectNoticePostById(anyMap())).thenReturn(before, after);

        service.updatePinned(7L, 42L, "Y", "writer", "작성자");

        verify(history).recordUpdate(eq(ChangeDoc.NOTICE), eq(7L), eq("writer"), eq(42L),
                eq("NT-20261214-0001"), same(before), same(after));
    }

    @Test
    void deleteRecordsTheNoticeThatWasRemoved() throws Exception {
        NoticeBoardPostVO existing = post("삭제 대상");
        when(dao.selectNoticePostById(anyMap())).thenReturn(existing);

        service.deletePost(7L, 42L, "writer", "작성자");

        verify(history).recordDelete(eq(ChangeDoc.NOTICE), eq(7L), eq("writer"), eq(42L),
                eq("NT-20261214-0001"), same(existing));
    }

    @Test
    void viewingANoticeNeverWritesHistory() throws Exception {
        when(dao.selectNoticePostById(anyMap())).thenReturn(post("제목"));

        service.getPost(7L, 42L, "reader");

        verify(history, never()).recordUpdate(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any());
    }
}
