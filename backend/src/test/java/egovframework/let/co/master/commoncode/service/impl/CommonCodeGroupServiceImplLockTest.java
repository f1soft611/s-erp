package egovframework.let.co.master.commoncode.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.commoncode.domain.model.CommonCodeGroupSaveRequestVO;
import egovframework.let.co.master.commoncode.domain.model.CommonCodeGroupVO;
import egovframework.let.co.master.commoncode.domain.repository.CommonCodeGroupDAO;

class CommonCodeGroupServiceImplLockTest {

    private static final String LOCK_MESSAGE = "잠긴 공통코드 그룹은 변경할 수 없습니다.";

    @Mock
    private CommonCodeGroupDAO commonCodeGroupDAO;

    private CommonCodeGroupServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        MockitoAnnotations.openMocks(this);
        service = new CommonCodeGroupServiceImpl(commonCodeGroupDAO);

        CommonCodeGroupVO locked = new CommonCodeGroupVO();
        locked.setCommonCodeGroupId(10L);
        locked.setGroupCode("SALES_STATUS");
        locked.setGroupNm("영업 상태");
        locked.setUseAt("Y");
        locked.setCodeLockYn("Y");
        when(commonCodeGroupDAO.selectGroupById(anyMap())).thenReturn(locked);
        when(commonCodeGroupDAO.selectGroupIdByCode(anyMap())).thenReturn(null);
    }

    @Test
    void deleteGroupInLockedGroupIsRejectedWithConflict() throws Exception {
        assertConflict(() -> service.deleteGroup(1L, 10L));

        verify(commonCodeGroupDAO, never()).deleteGroup(anyMap());
    }

    @Test
    void changingGroupCodeInLockedGroupIsRejectedWithConflict() throws Exception {
        assertConflict(() -> service.updateGroup(1L, 10L, payload("OTHER", "영업 상태", "Y"), false));

        verify(commonCodeGroupDAO, never()).updateGroup(anyMap());
    }

    @Test
    void deactivatingLockedGroupIsRejectedWithConflict() throws Exception {
        assertConflict(() -> service.updateGroup(1L, 10L, payload("SALES_STATUS", "영업 상태", "N"), false));

        verify(commonCodeGroupDAO, never()).updateGroup(anyMap());
    }

    @Test
    void renamingLockedGroupWithSameCodeAndUseAtIsAllowed() throws Exception {
        service.updateGroup(1L, 10L, payload("SALES_STATUS", "영업 진행 상태", "Y"), false);

        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(commonCodeGroupDAO).updateGroup(params.capture());
        assertThat(params.getValue().get("groupNm")).isEqualTo("영업 진행 상태");
        assertThat(params.getValue().get("groupCode")).isEqualTo("SALES_STATUS");
    }

    @Test
    void changingParentGroupOfLockedGroupIsRejectedWithConflict() throws Exception {
        stubLockedGroupWithParent();
        CommonCodeGroupSaveRequestVO payload = payload("SALES_STATUS", "영업 상태", "Y");
        payload.setParentGroupId(null);

        assertConflict(() -> service.updateGroup(1L, 10L, payload, false));

        verify(commonCodeGroupDAO, never()).updateGroup(anyMap());
    }

    @Test
    void keepingSameParentGroupOfLockedGroupIsAllowed() throws Exception {
        stubLockedGroupWithParent();
        CommonCodeGroupSaveRequestVO payload = payload("SALES_STATUS", "영업 진행 상태", "Y");
        payload.setParentGroupId(7L);

        service.updateGroup(1L, 10L, payload, false);

        verify(commonCodeGroupDAO).updateGroup(anyMap());
    }

    private void stubLockedGroupWithParent() throws Exception {
        CommonCodeGroupVO parent = new CommonCodeGroupVO();
        parent.setCommonCodeGroupId(7L);
        parent.setCodeLockYn("N");
        CommonCodeGroupVO lockedChild = new CommonCodeGroupVO();
        lockedChild.setCommonCodeGroupId(10L);
        lockedChild.setGroupCode("SALES_STATUS");
        lockedChild.setUseAt("Y");
        lockedChild.setCodeLockYn("Y");
        lockedChild.setParentGroupId(7L);
        when(commonCodeGroupDAO.selectGroupById(anyMap())).thenAnswer(invocation -> {
            Map<String, Object> params = invocation.getArgument(0);
            return Long.valueOf(7L).equals(params.get("groupId")) ? parent : lockedChild;
        });
    }

    @Test
    void renamingLockedGroupWithOmittedCodeIsAllowed() throws Exception {
        service.updateGroup(1L, 10L, payload(null, "영업 진행 상태", "y"), false);

        verify(commonCodeGroupDAO).updateGroup(anyMap());
    }

    private CommonCodeGroupVO existingWithLock(String lock) {
        CommonCodeGroupVO group = new CommonCodeGroupVO();
        group.setCommonCodeGroupId(10L);
        group.setGroupCode("SALES_STATUS");
        group.setGroupNm("영업 상태");
        group.setUseAt("Y");
        group.setCodeLockYn(lock);
        return group;
    }

    private Map<String, Object> captureUpdateParams() throws Exception {
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(commonCodeGroupDAO).updateGroup(params.capture());
        return params.getValue();
    }

    private void assertForbidden(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call)
                .isInstanceOfSatisfying(ResponseStatusException.class, exception -> {
                    assertThat(exception.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(exception.getReason()).isEqualTo("잠금 설정은 플랫폼 관리자만 변경할 수 있습니다.");
                });
    }

    @Test
    void platformAdminCanLockUnlockedGroup() throws Exception {
        when(commonCodeGroupDAO.selectGroupById(anyMap())).thenReturn(existingWithLock("N"));
        CommonCodeGroupSaveRequestVO payload = payload("SALES_STATUS", "영업 상태", "Y");
        payload.setCodeLockYn("Y");

        service.updateGroup(1L, 10L, payload, true);

        assertThat(captureUpdateParams().get("codeLockYn")).isEqualTo("Y");
    }

    @Test
    void platformAdminCanUnlockLockedGroupWithRename() throws Exception {
        CommonCodeGroupSaveRequestVO payload = payload("SALES_STATUS", "영업 진행 상태", "Y");
        payload.setCodeLockYn("N");

        service.updateGroup(1L, 10L, payload, true);

        Map<String, Object> params = captureUpdateParams();
        assertThat(params.get("codeLockYn")).isEqualTo("N");
        assertThat(params.get("groupNm")).isEqualTo("영업 진행 상태");
    }

    @Test
    void unlockPlusUseAtChangeIsStillConflict() throws Exception {
        CommonCodeGroupSaveRequestVO payload = payload("SALES_STATUS", "영업 상태", "N");
        payload.setCodeLockYn("N");

        assertConflict(() -> service.updateGroup(1L, 10L, payload, true));

        verify(commonCodeGroupDAO, never()).updateGroup(anyMap());
    }

    @Test
    void nonAdminChangingLockIsForbidden() throws Exception {
        when(commonCodeGroupDAO.selectGroupById(anyMap())).thenReturn(existingWithLock("N"));
        CommonCodeGroupSaveRequestVO payload = payload("SALES_STATUS", "영업 상태", "Y");
        payload.setCodeLockYn("Y");

        assertForbidden(() -> service.updateGroup(1L, 10L, payload, false));

        verify(commonCodeGroupDAO, never()).updateGroup(anyMap());
    }

    @Test
    void nonAdminSendingSameLockValueIsAllowed() throws Exception {
        CommonCodeGroupSaveRequestVO payload = payload("SALES_STATUS", "영업 진행 상태", "Y");
        payload.setCodeLockYn("y");

        service.updateGroup(1L, 10L, payload, false);

        assertThat(captureUpdateParams().get("codeLockYn")).isEqualTo("Y");
    }

    @Test
    void omittedLockIsNotWrittenSoConcurrentAdminLockSurvives() throws Exception {
        service.updateGroup(1L, 10L, payload("SALES_STATUS", "영업 진행 상태", "Y"), false);

        assertThat(captureUpdateParams()).doesNotContainKey("codeLockYn");
    }

    @Test
    void lockValueOtherThanYOrNIsRejectedAsBadInput() throws Exception {
        CommonCodeGroupSaveRequestVO payload = payload("SALES_STATUS", "영업 상태", "Y");
        payload.setCodeLockYn("true");

        assertThatThrownBy(() -> service.updateGroup(1L, 10L, payload, true))
                .isInstanceOf(IllegalArgumentException.class);

        verify(commonCodeGroupDAO, never()).updateGroup(anyMap());
    }

    @Test
    void createGroupDefaultsLockToN() throws Exception {
        when(commonCodeGroupDAO.insertGroup(anyMap())).thenReturn(10L);

        service.createGroup(1L, payload("NEW_GROUP", "신규", "Y"), false);

        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(commonCodeGroupDAO).insertGroup(params.capture());
        assertThat(params.getValue().get("codeLockYn")).isEqualTo("N");
    }

    @Test
    void adminCanCreateLockedGroupButNonAdminCannot() throws Exception {
        when(commonCodeGroupDAO.insertGroup(anyMap())).thenReturn(10L);
        CommonCodeGroupSaveRequestVO payload = payload("NEW_GROUP", "신규", "Y");
        payload.setCodeLockYn("Y");

        assertForbidden(() -> service.createGroup(1L, payload, false));
        verify(commonCodeGroupDAO, never()).insertGroup(anyMap());

        service.createGroup(1L, payload, true);
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(commonCodeGroupDAO).insertGroup(params.capture());
        assertThat(params.getValue().get("codeLockYn")).isEqualTo("Y");
    }

    @Test
    void unlockedGroupStillAllowsDelete() throws Exception {
        CommonCodeGroupVO unlocked = new CommonCodeGroupVO();
        unlocked.setCommonCodeGroupId(10L);
        unlocked.setCodeLockYn("N");
        when(commonCodeGroupDAO.selectGroupById(anyMap())).thenReturn(unlocked);

        service.deleteGroup(1L, 10L);

        verify(commonCodeGroupDAO).deleteGroup(anyMap());
    }

    private void assertConflict(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call)
                .isInstanceOfSatisfying(ResponseStatusException.class, exception -> {
                    assertThat(exception.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(exception.getReason()).isEqualTo(LOCK_MESSAGE);
                });
    }

    private CommonCodeGroupSaveRequestVO payload(String groupCode, String groupNm, String useAt) {
        CommonCodeGroupSaveRequestVO payload = new CommonCodeGroupSaveRequestVO();
        payload.setGroupCode(groupCode);
        payload.setGroupNm(groupNm);
        payload.setUseAt(useAt);
        return payload;
    }
}
