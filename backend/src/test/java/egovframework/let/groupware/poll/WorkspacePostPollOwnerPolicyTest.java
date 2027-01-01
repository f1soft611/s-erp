package egovframework.let.groupware.poll;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.groupware.poll.domain.model.PollOwnerAccessVO;
import egovframework.let.groupware.poll.domain.model.PollOwnerRowVO;
import egovframework.let.groupware.poll.domain.repository.PollDAO;
import egovframework.let.groupware.poll.service.impl.WorkspacePostPollOwnerPolicy;

class WorkspacePostPollOwnerPolicyTest {
    private final PollDAO dao = mock(PollDAO.class);
    private final WorkspaceAccessService accessService = mock(WorkspaceAccessService.class);
    private final WorkspaceUserVO me = new WorkspaceUserVO();
    private final LoginVO user = new LoginVO();
    private WorkspacePostPollOwnerPolicy policy;

    @BeforeEach
    void setUp() throws Exception {
        user.setTenantId(71L);
        user.setId("hong");
        when(accessService.requireUser(user)).thenReturn(me);
        policy = new WorkspacePostPollOwnerPolicy(dao, accessService);
        when(dao.selectWorkspacePostOwners(eq(71L), any())).thenReturn(Arrays.asList(
                row(1L, 10L, "hong"), row(2L, 10L, "kim"), row(3L, 20L, "hong"), row(4L, 30L, "hong")));
        // 방 10: 쓰기, 방 20: 읽기, 방 30: 구성원 아님
        when(accessService.requireRoomLevel(eq(user), eq(me), eq(10L), anyInt(), any())).thenReturn(2);
        when(accessService.requireRoomLevel(eq(user), eq(me), eq(20L), anyInt(), any())).thenReturn(1);
        when(accessService.requireRoomLevel(eq(user), eq(me), eq(30L), anyInt(), any()))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @Test
    void roomReadersRespondAndOnlyTheWritingRegistrantEdits() throws Exception {
        Map<Long, PollOwnerAccessVO> result = policy.readable(user, Arrays.asList(1L, 2L, 3L, 4L, 5L));

        assertThat(policy.ownerType()).isEqualTo("WORKSPACE_POST");
        assertThat(result.keySet()).containsExactly(1L, 2L, 3L);
        assertThat(result.get(1L).isEditable()).isTrue();
        assertThat(result.get(2L).isEditable()).isFalse();
        assertThat(result.get(3L).isEditable()).isFalse();
        assertThat(result.values()).allMatch(PollOwnerAccessVO::isRespondable);
    }

    @Test
    void postsInRoomsTheUserCannotSeeAreNotFound() {
        assertThatThrownBy(() -> policy.require(user, 4L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    private PollOwnerRowVO row(Long postId, Long roomId, String writerId) {
        PollOwnerRowVO row = new PollOwnerRowVO();
        row.setOwnerId(postId);
        row.setRoomId(roomId);
        row.setWriterId(writerId);
        return row;
    }
}
