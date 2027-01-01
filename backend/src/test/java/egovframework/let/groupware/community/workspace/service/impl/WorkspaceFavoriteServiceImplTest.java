package egovframework.let.groupware.community.workspace.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;

class WorkspaceFavoriteServiceImplTest {

    private final WorkspaceDAO dao = mock(WorkspaceDAO.class);
    private final WorkspaceAccessService access = mock(WorkspaceAccessService.class);
    private final WorkspaceFavoriteServiceImpl service = new WorkspaceFavoriteServiceImpl(dao, access);
    private final LoginVO user = new LoginVO();
    private final WorkspaceUserVO me = new WorkspaceUserVO();

    @BeforeEach
    void setUp() throws Exception {
        user.setTenantId(3L);
        user.setId("u1");
        me.setUserId(11L);
        when(access.requireUser(user)).thenReturn(me);
    }

    @SuppressWarnings("unchecked")
    private ArgumentCaptor<Map<String, Object>> params() {
        return ArgumentCaptor.forClass(Map.class);
    }

    @Test
    void listsOnlyTheSignedInUsersFavorites() throws Exception {
        service.list(user);

        ArgumentCaptor<Map<String, Object>> captor = params();
        verify(access).requireMenuPermission(user);
        verify(dao).selectFavorites(captor.capture());
        assertThat(captor.getValue()).containsEntry("tenantId", 3L).containsEntry("userId", 11L);
    }

    @Test
    void addsARoomAfterCheckingReadAccess() throws Exception {
        service.add(user, "ROOM", 7L);

        ArgumentCaptor<Map<String, Object>> captor = params();
        verify(access).requireRoomLevel(eq(user), eq(me), eq(7L), eq(WorkspaceAccessService.LEVEL_READ), any());
        verify(dao).insertFavorite(captor.capture());
        assertThat(captor.getValue()).containsEntry("tenantId", 3L).containsEntry("userId", 11L)
                .containsEntry("targetType", "ROOM").containsEntry("targetId", 7L);
    }

    @Test
    void doesNotAddWhatTheUserCannotSee() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND)).when(access)
                .requireRoomLevel(any(), any(), any(), anyInt(), any());

        assertThatThrownBy(() -> service.add(user, "ROOM", 7L)).isInstanceOf(ResponseStatusException.class);
        verify(dao, never()).insertFavorite(any());
    }

    @Test
    void rejectsAnUnknownTargetType() throws Exception {
        assertThatThrownBy(() -> service.add(user, "APP", 1L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        assertThatThrownBy(() -> service.remove(user, "POST", 1L)).isInstanceOf(ResponseStatusException.class);
        verify(dao, never()).insertFavorite(any());
        verify(dao, never()).deleteFavorite(any());
    }

    @Test
    void removesOwnFavoriteEvenAfterAccessWasLost() throws Exception {
        service.remove(user, "ROOM", 7L);

        ArgumentCaptor<Map<String, Object>> captor = params();
        verify(dao).deleteFavorite(captor.capture());
        assertThat(captor.getValue()).containsEntry("tenantId", 3L).containsEntry("userId", 11L)
                .containsEntry("targetId", 7L);
        verify(access, never()).requireRoomLevel(any(), any(), any(), anyInt(), any());
    }
}
