package egovframework.let.groupware.schedule;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.notification.service.NotificationService;
import egovframework.let.groupware.schedule.domain.model.ScheduleSaveVO;
import egovframework.let.groupware.schedule.domain.model.ScheduleShareVO;
import egovframework.let.groupware.schedule.domain.model.ScheduleVO;
import egovframework.let.groupware.schedule.domain.repository.ScheduleDAO;
import egovframework.let.groupware.schedule.service.impl.ScheduleServiceImpl;

class ScheduleServiceTest {
    private final ScheduleDAO dao = mock(ScheduleDAO.class);
    private final NotificationService notifications = mock(NotificationService.class);
    private final ScheduleServiceImpl service = new ScheduleServiceImpl(dao, notifications);
    private LoginVO user;

    @BeforeEach
    void setUp() {
        user = new LoginVO();
        user.setTenantId(71L);
        user.setUniqId("9");
        user.setId("tester");
        user.setName("홍길동");
        user.setRoleCode("TENANT_ADMIN");
        when(dao.updateSchedule(anyLong(), anyLong(), anyLong(), any())).thenReturn(1);
    }

    @Test
    void requiresAuthenticatedUser() {
        assertThatThrownBy(() -> service.list(null, "2026-12-01", "2026-12-31")).hasMessageContaining("401");
    }

    @Test
    void listTellsWhoIsAsking() throws Exception {
        assertThat(service.list(user, "2026-12-01", "2026-12-31").getUserId()).isEqualTo(9L);
    }

    @Test
    void scheduleDeletedWhileEditingIsNotFound() {
        when(dao.selectSchedule(71L, 9L, 4L)).thenReturn(stored(4, "SHARED", 9));
        when(dao.updateSchedule(anyLong(), anyLong(), anyLong(), any())).thenReturn(0);
        when(dao.countActiveUsers(71L, Collections.singletonList(10L))).thenReturn(1);
        ScheduleSaveVO shared = input("SHARED");
        shared.setShareUserIds(Collections.singletonList(10L));
        assertThatThrownBy(() -> service.update(user, 4L, shared)).hasMessageContaining("404");
        verify(dao, never()).insertShare(anyLong(), anyLong(), anyLong());
    }

    @Test
    void rejectsBadRange() {
        assertThatThrownBy(() -> service.list(user, "2026-12-31", "2026-12-01")).hasMessageContaining("400");
        assertThatThrownBy(() -> service.list(user, "2026-01-01", "2026-12-31")).hasMessageContaining("400");
        assertThatThrownBy(() -> service.list(user, "x", "2026-12-31")).hasMessageContaining("400");
    }

    @Test
    void listMarksEditableByScopeAndPermission() throws Exception {
        when(dao.selectSchedules(71L, 9L, "2026-12-01", "2026-12-31")).thenReturn(Arrays.asList(
                stored(1, "PERSONAL", 9), stored(2, "COMPANY", 9), stored(3, "SHARED", 8)));
        assertThat(service.list(user, "2026-12-01", "2026-12-31").getSchedules())
                .extracting(ScheduleVO::isEditable).containsExactly(true, false, false);
        grantCompany();
        assertThat(service.list(user, "2026-12-01", "2026-12-31").getSchedules())
                .extracting(ScheduleVO::isEditable).containsExactly(true, true, false);
    }

    @Test
    void companyScheduleNeedsGrantedPermissionEvenForAdmin() {
        assertThatThrownBy(() -> service.create(user, input("COMPANY"))).hasMessageContaining("403");
        verify(dao, never()).insertSchedule(anyLong(), anyLong(), any());
    }

    @Test
    void rejectsInvalidInput() {
        ScheduleSaveVO blank = input("PERSONAL");
        blank.setTitle("  ");
        ScheduleSaveVO half = input("PERSONAL");
        half.setEndTime(null);
        ScheduleSaveVO reversed = input("PERSONAL");
        reversed.setEndTime("08:00");
        ScheduleSaveVO longPlace = input("PERSONAL");
        longPlace.setPlace(new String(new char[201]).replace('\0', 'a'));
        ScheduleSaveVO selfOnly = input("SHARED");
        selfOnly.setShareUserIds(Collections.singletonList(9L));
        ScheduleSaveVO unknownScope = input("ALL");
        for (ScheduleSaveVO invalid : Arrays.asList(null, blank, half, reversed, longPlace, selfOnly, unknownScope)) {
            assertThatThrownBy(() -> service.create(user, invalid)).hasMessageContaining("400");
        }
        verify(dao, never()).insertSchedule(anyLong(), anyLong(), any());
    }

    @Test
    void rejectsShareTargetsOutsideActiveTenantUsers() {
        ScheduleSaveVO shared = input("SHARED");
        shared.setShareUserIds(Arrays.asList(10L, 11L));
        when(dao.countActiveUsers(71L, Arrays.asList(10L, 11L))).thenReturn(1);
        assertThatThrownBy(() -> service.create(user, shared)).hasMessageContaining("400");
        verify(dao, never()).insertSchedule(anyLong(), anyLong(), any());
    }

    @Test
    void createsSharedScheduleWithoutSelfOrDuplicates() throws Exception {
        ScheduleSaveVO shared = input("SHARED");
        shared.setShareUserIds(Arrays.asList(10L, 9L, 10L));
        when(dao.countActiveUsers(71L, Collections.singletonList(10L))).thenReturn(1);
        when(dao.insertSchedule(anyLong(), anyLong(), any())).thenReturn(5L);
        when(dao.selectSchedule(71L, 9L, 5L)).thenReturn(stored(5, "SHARED", 9));
        service.create(user, shared);
        verify(dao).insertShare(71L, 5L, 10L);
        verify(dao, never()).insertShare(71L, 5L, 9L);
    }

    @Test
    void notifiesEveryShareTargetWhenShared() throws Exception {
        ScheduleSaveVO shared = input("SHARED");
        shared.setShareUserIds(Arrays.asList(10L, 9L, 11L));
        when(dao.countActiveUsers(71L, Arrays.asList(10L, 11L))).thenReturn(2);
        when(dao.insertSchedule(anyLong(), anyLong(), any())).thenReturn(5L);
        service.create(user, shared);
        for (long target : new long[] {10L, 11L}) {
            verify(notifications).createEvent(71L, target, "SCHEDULE_SHARED", "SCHEDULE", 5L,
                    "일정이 공유되었습니다.", "홍길동님 · 2026-12-28 09:00 · 회의");
        }
        org.mockito.Mockito.verifyNoMoreInteractions(notifications);
    }

    @Test
    void notifiesOnlyNewlyAddedTargetsOnUpdate() throws Exception {
        when(dao.selectSchedule(71L, 9L, 4L)).thenReturn(stored(4, "SHARED", 9));
        ScheduleShareVO before = new ScheduleShareVO();
        before.setScheduleId(4L);
        before.setUserId(10L);
        when(dao.selectShares(anyLong(), anyList())).thenReturn(new ArrayList<>(Collections.singletonList(before)));
        when(dao.countActiveUsers(71L, Collections.singletonList(11L))).thenReturn(1);
        ScheduleSaveVO shared = input("SHARED");
        shared.setShareUserIds(Arrays.asList(10L, 11L));
        shared.setStartTime(null);
        shared.setEndTime(null);
        service.update(user, 4L, shared);
        verify(notifications).createEvent(71L, 11L, "SCHEDULE_SHARED", "SCHEDULE", 4L,
                "일정이 공유되었습니다.", "홍길동님 · 2026-12-28 종일 · 회의");
        org.mockito.Mockito.verifyNoMoreInteractions(notifications);
    }

    @Test
    void sendsNothingForPersonalSchedules() throws Exception {
        when(dao.insertSchedule(anyLong(), anyLong(), any())).thenReturn(5L);
        service.create(user, input("PERSONAL"));
        org.mockito.Mockito.verifyNoInteractions(notifications);
    }

    @Test
    void hidesInvisibleScheduleAsNotFound() {
        assertThatThrownBy(() -> service.update(user, 1L, input("PERSONAL"))).hasMessageContaining("404");
        assertThatThrownBy(() -> service.delete(user, 1L)).hasMessageContaining("404");
    }

    @Test
    void shareRecipientCannotChangeOrDelete() {
        when(dao.selectSchedule(71L, 9L, 3L)).thenReturn(stored(3, "SHARED", 8));
        assertThatThrownBy(() -> service.update(user, 3L, input("SHARED"))).hasMessageContaining("403");
        assertThatThrownBy(() -> service.delete(user, 3L)).hasMessageContaining("403");
        verify(dao, never()).deleteSchedule(anyLong(), anyLong());
    }

    @Test
    void permissionHolderEditsOthersCompanyScheduleButCannotChangeItsScope() throws Exception {
        grantCompany();
        when(dao.selectSchedule(71L, 9L, 2L)).thenReturn(stored(2, "COMPANY", 8));
        assertThatThrownBy(() -> service.update(user, 2L, input("PERSONAL"))).hasMessageContaining("403");
        service.update(user, 2L, input("COMPANY"));
        verify(dao).updateSchedule(anyLong(), anyLong(), anyLong(), any());
    }

    @Test
    void keepsExistingShareTargetsEvenIfTheyLeftAndClearsThemOnScopeChange() throws Exception {
        when(dao.selectSchedule(71L, 9L, 4L)).thenReturn(stored(4, "SHARED", 9));
        ScheduleShareVO left = new ScheduleShareVO();
        left.setScheduleId(4L);
        left.setUserId(10L);
        when(dao.selectShares(anyLong(), anyList())).thenReturn(new ArrayList<>(Collections.singletonList(left)));
        ScheduleSaveVO shared = input("SHARED");
        shared.setShareUserIds(Collections.singletonList(10L));
        service.update(user, 4L, shared);
        verify(dao, never()).countActiveUsers(anyLong(), anyList());
        verify(dao).insertShare(71L, 4L, 10L);

        service.update(user, 4L, input("PERSONAL"));
        verify(dao, org.mockito.Mockito.times(2)).deleteShares(71L, 4L);
    }

    @Test
    void deleteRemovesSharesBeforeSchedule() throws Exception {
        when(dao.selectSchedule(71L, 9L, 1L)).thenReturn(stored(1, "PERSONAL", 9));
        service.delete(user, 1L);
        org.mockito.InOrder order = org.mockito.Mockito.inOrder(dao);
        order.verify(dao).deleteShares(71L, 1L);
        order.verify(dao).deleteSchedule(71L, 1L);
    }

    private void grantCompany() {
        when(dao.countCompanyPermission(71L, "tester")).thenReturn(1);
    }

    private ScheduleVO stored(long id, String scope, long createdBy) {
        ScheduleVO schedule = new ScheduleVO();
        schedule.setScheduleId(id);
        schedule.setScopeCode(scope);
        schedule.setCreatedBy(createdBy);
        return schedule;
    }

    private ScheduleSaveVO input(String scope) {
        ScheduleSaveVO input = new ScheduleSaveVO();
        input.setScopeCode(scope);
        input.setTitle("회의");
        input.setScheduleDate("2026-12-28");
        input.setStartTime("09:00");
        input.setEndTime("10:00");
        return input;
    }
}
