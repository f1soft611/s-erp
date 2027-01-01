package egovframework.let.groupware.community.workspace.service.impl;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.notification.service.NotificationService;

class WorkspaceNoticesTest {

    private static final long ACTOR = 1L;
    private static final long ASSIGNEE = 2L;
    private static final long WRITER = 3L;

    private final WorkspaceDAO dao = mock(WorkspaceDAO.class);
    private final NotificationService notifications = mock(NotificationService.class);
    private final WorkspaceRoomVO room = new WorkspaceRoomVO();
    private WorkspaceNotices notices;

    @BeforeEach
    void setUp() throws Exception {
        LoginVO user = new LoginVO();
        user.setTenantId(10L);
        room.setRoomId(7L);
        room.setName("영업방");
        room.setNotify(true);
        room.setAssigneeFieldId(4L);
        when(dao.selectRoomById(anyMap())).thenReturn(room);
        when(dao.selectUserIdByLoginCode(anyMap())).thenReturn(WRITER);
        when(dao.selectRoomAudienceUserIds(anyMap())).thenReturn(Arrays.asList(ACTOR, ASSIGNEE, WRITER));
        when(dao.insertNotify(anyMap())).thenReturn(99L);
        notices = new WorkspaceNotices(dao, notifications, user, ACTOR);
    }

    private static WorkspacePostVO post(long id, String title, long assignee) {
        WorkspacePostVO post = new WorkspacePostVO();
        post.setPostId(id);
        post.setRoomId(7L);
        post.setTitle(title);
        post.setWriterId("writer");
        post.setValuesJson("{\"f4\":" + assignee + "}");
        return post;
    }

    private void sent(long recipient, String summary) throws Exception {
        verify(notifications).createEvent(10L, recipient, "WORKSPACE_POST_CHANGED", "WORKSPACE_EVENT", 99L,
                "Works 방 알림", summary);
    }

    private void notSent(long recipient) throws Exception {
        verify(notifications, never()).createEvent(any(), eq(recipient), any(), any(), any(), any(), any());
    }

    @Test
    void newPostGoesToTheAssigneeOnly() throws Exception {
        notices.add(post(5, "견적", ASSIGNEE), WorkspaceNotices.Action.CREATED);
        notices.send();
        sent(ASSIGNEE, "영업방: 등록 · 견적");
        notSent(WRITER);
    }

    @Test
    void oneSaveSendsOneNoticePerPerson() throws Exception {
        notices.add(post(5, "견적", ASSIGNEE), WorkspaceNotices.Action.UPDATED);
        notices.add(post(6, "납품", ASSIGNEE), WorkspaceNotices.Action.DELETED);
        notices.send();
        sent(ASSIGNEE, "영업방: 2건 (수정 1, 삭제 1)");
        sent(WRITER, "영업방: 2건 (수정 1, 삭제 1)");
    }

    @Test
    void skipsTheActorAndPeopleWhoCannotReadTheRoom() throws Exception {
        when(dao.selectRoomAudienceUserIds(anyMap())).thenReturn(Arrays.asList(ACTOR));
        notices.add(post(5, "견적", ACTOR), WorkspaceNotices.Action.UPDATED);
        notices.send();
        notSent(ACTOR);
        notSent(WRITER);
    }

    @Test
    void sendsNothingWhenTheRoomHasNoticesOff() throws Exception {
        room.setNotify(false);
        notices.add(post(5, "견적", ASSIGNEE), WorkspaceNotices.Action.CREATED);
        notices.send();
        verify(notifications, never()).createEvent(any(), any(), any(), any(), any(), any(), any());
    }
}
