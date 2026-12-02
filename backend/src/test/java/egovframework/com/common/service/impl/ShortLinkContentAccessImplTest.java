package egovframework.com.common.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.service.CommentOwnerAccessService;
import egovframework.let.groupware.approval.write.service.DocumentApprovalWriteService;
import egovframework.let.groupware.community.notice.domain.model.NoticeBoardPostVO;
import egovframework.let.groupware.community.notice.service.NoticeBoardService;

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
                mock(DocumentApprovalWriteService.class), notices, mock(CommentOwnerAccessService.class));

        assertThat(access.noticePreview(user, 42L)).containsEntry("title", "공지");
        verify(notices, never()).getPost(11L, 42L, "user");
    }
}
