package egovframework.com.common.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.service.CommentOwnerAccessService;
import egovframework.let.groupware.approval.write.service.DocumentApprovalWriteService;
import egovframework.let.groupware.community.archive.service.ArchiveBoardService;
import egovframework.let.groupware.community.notice.domain.model.NoticeBoardPostVO;
import egovframework.let.groupware.community.notice.service.NoticeBoardService;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostVO;
import egovframework.let.groupware.community.workspace.service.WorkspacePostService;

class ShortLinkContentAccessImplTest {
    @Test
    void noticePreviewUsesNonViewingRead() throws Exception {
        NoticeBoardService notices = mock(NoticeBoardService.class);
        NoticeBoardPostVO post = new NoticeBoardPostVO();
        post.setPostId(42L);
        post.setTitle("공지");
        when(notices.getPost(11L, 42L)).thenReturn(post);
        LoginVO user = new LoginVO();
        user.setTenantId(11L);
        user.setId("user");
        ShortLinkContentAccessImpl access = new ShortLinkContentAccessImpl(
                mock(DocumentApprovalWriteService.class), notices, mock(CommentOwnerAccessService.class),
                mock(WorkspacePostService.class), mock(ArchiveBoardService.class));

        assertThat(access.noticePreview(user, 42L)).containsEntry("title", "공지");
        verify(notices, never()).getPost(11L, 42L, "user");
    }

    private static LoginVO workspaceUser() {
        LoginVO user = new LoginVO();
        user.setTenantId(11L);
        user.setId("user");
        return user;
    }

    private static ShortLinkContentAccessImpl accessWith(WorkspacePostService workspace) {
        return new ShortLinkContentAccessImpl(mock(DocumentApprovalWriteService.class),
                mock(NoticeBoardService.class), mock(CommentOwnerAccessService.class), workspace,
                mock(ArchiveBoardService.class));
    }

    @Test
    void workspacePostIsReadableOnlyThroughTheWorkspaceAccessCheck() throws Exception {
        WorkspacePostService workspace = mock(WorkspacePostService.class);
        LoginVO user = workspaceUser();
        WorkspacePostVO post = new WorkspacePostVO();
        post.setPostId(9L);
        when(workspace.getPost(user, 9L)).thenReturn(post);
        ShortLinkContentAccessImpl access = accessWith(workspace);

        access.requireReadable(user, "WORKSPACE_POST", 9L);

        when(workspace.getPost(user, 10L)).thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));
        assertThatThrownBy(() -> access.requireReadable(user, "WORKSPACE_POST", 10L))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void workspacePostPreviewCarriesDocNoAndPlainTextBody() throws Exception {
        WorkspacePostService workspace = mock(WorkspacePostService.class);
        LoginVO user = workspaceUser();
        WorkspacePostVO post = new WorkspacePostVO();
        post.setPostId(9L);
        post.setRoomId(3L);
        post.setTitle("계약서 검토");
        post.setDocNo("WS-20261214-0001");
        post.setWriterName("박지훈");
        post.setBody("<p>2차 <b>초안</b>입니다.</p><script>alert(1)</script>");
        when(workspace.getPost(user, 9L)).thenReturn(post);

        java.util.Map<String, Object> preview = accessWith(workspace).workspacePostPreview(user, 9L);

        assertThat(preview).containsEntry("postId", 9L).containsEntry("roomId", 3L)
                .containsEntry("title", "계약서 검토").containsEntry("docNo", "WS-20261214-0001")
                .containsEntry("writerName", "박지훈");
        assertThat((String) preview.get("bodyText")).contains("2차 초안입니다.").doesNotContain("<").doesNotContain("alert");
    }

    @Test
    void archiveFileIsReadableOnlyThroughTheArchiveAccessCheck() throws Exception {
        ArchiveBoardService archive = mock(ArchiveBoardService.class);
        LoginVO user = workspaceUser();
        ShortLinkContentAccessImpl access = new ShortLinkContentAccessImpl(mock(DocumentApprovalWriteService.class),
                mock(NoticeBoardService.class), mock(CommentOwnerAccessService.class),
                mock(WorkspacePostService.class), archive);

        access.requireReadable(user, "ARCHIVE_FILE", 7L);

        verify(archive).requireReadableFile(user, 7L);
    }
}
