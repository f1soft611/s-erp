package egovframework.let.groupware.community.workspace.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;

class WorkspacePostReadServiceTest {
    private final WorkspaceDAO dao = mock(WorkspaceDAO.class);
    private final WorkspaceAccessService accessService = mock(WorkspaceAccessService.class);
    private final LoginVO user = new LoginVO();
    private final WorkspaceUserVO me = new WorkspaceUserVO();
    private WorkspaceUnreadServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        user.setTenantId(71L);
        user.setId("hong");
        when(accessService.requireUser(user)).thenReturn(me);
        service = new WorkspaceUnreadServiceImpl(dao, accessService);
        WorkspacePostVO post = new WorkspacePostVO();
        post.setRoomId(10L);
        when(dao.selectPostById(anyMap())).thenReturn(post);
        when(dao.countPostViews(anyMap())).thenReturn(3);
    }

    @Test
    void recordsTheReaderAndReturnsTheCount() throws Exception {
        assertThat(service.markPostRead(user, 5L)).isEqualTo(3);
        verify(dao).insertPostView(anyMap());
    }

    @Test
    void doesNotRecordForSomeoneWhoCannotSeeTheRoom() throws Exception {
        when(accessService.requireRoomLevel(eq(user), eq(me), eq(10L), anyInt(), any()))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));

        assertThatThrownBy(() -> service.markPostRead(user, 5L)).isInstanceOf(ResponseStatusException.class);
        verify(dao, never()).insertPostView(anyMap());
    }
}
