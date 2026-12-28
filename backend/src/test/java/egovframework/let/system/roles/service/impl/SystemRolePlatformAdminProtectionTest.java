package egovframework.let.system.roles.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.system.roles.domain.model.SystemRoleSaveRequestVO;
import egovframework.let.system.roles.domain.model.SystemRoleSearchConditionVO;
import egovframework.let.system.roles.domain.model.SystemRoleUserAssignRequestVO;
import egovframework.let.system.roles.domain.model.SystemRoleUserMapListVO;
import egovframework.let.system.roles.domain.model.SystemRoleVO;
import egovframework.let.system.roles.domain.repository.SystemRoleDAO;

@ExtendWith(MockitoExtension.class)
class SystemRolePlatformAdminProtectionTest {

    private static final Long TENANT = 1L;
    private static final Long PLATFORM_ROLE_ID = 10L;
    private static final Long NORMAL_ROLE_ID = 20L;
    private static final Long ADMIN_ROLE_ID = 30L;

    @Mock
    private SystemRoleDAO dao;

    private SystemRoleServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new SystemRoleServiceImpl(dao);
    }

    private SystemRoleVO role(Long id, String code) {
        SystemRoleVO vo = new SystemRoleVO();
        vo.setRoleId(id);
        vo.setTenantId(TENANT);
        vo.setRoleCode(code);
        vo.setRoleNm(code);
        vo.setUseAt("Y");
        return vo;
    }

    private void stubById(Long id, String code) throws Exception {
        when(dao.selectRoleById(anyMap())).thenAnswer(inv -> {
            Map<String, Object> p = inv.getArgument(0);
            return id.equals(p.get("roleId")) ? role(id, code) : null;
        });
    }

    private SystemRoleSaveRequestVO payload(String code, String name, String desc, String useAt) {
        SystemRoleSaveRequestVO p = new SystemRoleSaveRequestVO();
        p.setRoleCode(code);
        p.setRoleNm(name);
        p.setRoleDc(desc);
        p.setUseAt(useAt);
        return p;
    }

    private void forbidden(ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void createPlatformAdminVariantsRejected() throws Exception {
        for (String code : Arrays.asList("PLATFORM_ADMIN", "platform_admin", " PLATFORM_ADMIN ", "Platform_Admin")) {
            forbidden(() -> service.createRole(TENANT, payload(code, "x", null, "Y")));
        }
        verify(dao, never()).insertRole(anyMap());
    }

    @Test
    void renameOtherRoleToPlatformAdminRejected() throws Exception {
        stubById(NORMAL_ROLE_ID, "SALES");
        for (String code : Arrays.asList("PLATFORM_ADMIN", "platform_admin", " Platform_Admin ")) {
            forbidden(() -> service.updateRole(TENANT, NORMAL_ROLE_ID, payload(code, "n", null, "Y")));
        }
        verify(dao, never()).updateRole(anyMap());
    }

    @Test
    void updatePlatformAdminRoleRejected() throws Exception {
        stubById(PLATFORM_ROLE_ID, "PLATFORM_ADMIN");
        forbidden(() -> service.updateRole(TENANT, PLATFORM_ROLE_ID, payload("PLATFORM_ADMIN", "새이름", "d", "Y")));
        forbidden(() -> service.updateRole(TENANT, PLATFORM_ROLE_ID, payload("PLATFORM_ADMIN", "n", "새설명", "Y")));
        forbidden(() -> service.updateRole(TENANT, PLATFORM_ROLE_ID, payload("PLATFORM_ADMIN", "n", "d", "N")));
        verify(dao, never()).updateRole(anyMap());
    }

    @Test
    void assignUserToPlatformAdminRejectedEvenForPlatformAdmin() throws Exception {
        stubById(PLATFORM_ROLE_ID, "PLATFORM_ADMIN");
        SystemRoleUserAssignRequestVO req = new SystemRoleUserAssignRequestVO();
        req.setLoginId(5L);
        forbidden(() -> service.assignUserToRole(TENANT, PLATFORM_ROLE_ID, req, true));
        verify(dao, never()).insertRoleUserMapping(anyMap());
    }

    @Test
    void removeUserFromPlatformAdminRejected() throws Exception {
        stubById(PLATFORM_ROLE_ID, "PLATFORM_ADMIN");
        forbidden(() -> service.removeUserFromRole(TENANT, PLATFORM_ROLE_ID, 5L, true));
        verify(dao, never()).deleteRoleUserMapping(anyMap());
    }

    @Test
    void nonPlatformCannotChangePlatformAdminMenuPermissionsButPlatformAdminCan() throws Exception {
        stubById(PLATFORM_ROLE_ID, "PLATFORM_ADMIN");
        forbidden(() -> service.requireMenuPermissionsEditable(TENANT, PLATFORM_ROLE_ID, false));
        service.requireMenuPermissionsEditable(TENANT, PLATFORM_ROLE_ID, true);
    }

    @Test
    void otherRolesUnchanged() throws Exception {
        when(dao.selectRoleIdByCode(anyMap())).thenReturn(null);
        when(dao.insertRole(anyMap())).thenReturn(NORMAL_ROLE_ID);
        stubById(NORMAL_ROLE_ID, "SALES");
        assertThat(service.createRole(TENANT, payload("SALES", "영업", null, "Y")).getProtectedRole()).isFalse();
        assertThat(service.updateRole(TENANT, NORMAL_ROLE_ID, payload("SALES", "영업2", "d", "N"))).isNotNull();
        verify(dao).updateRole(anyMap());
        service.requireMenuPermissionsEditable(TENANT, NORMAL_ROLE_ID, false);
        when(dao.deleteRoleUserMapping(anyMap())).thenReturn(1);
        assertThat(service.removeUserFromRole(TENANT, NORMAL_ROLE_ID, 5L, false)).isTrue();
        SystemRoleUserAssignRequestVO req = new SystemRoleUserAssignRequestVO();
        req.setLoginId(5L);
        when(dao.selectRoleUserMappingId(anyMap())).thenReturn(null);
        assertThat(service.assignUserToRole(TENANT, NORMAL_ROLE_ID, req, false).getAssigned()).isTrue();
    }

    @Test
    void saveResponseCountMatchesListForNonPlatformCaller() throws Exception {
        when(dao.selectRoleIdByCode(anyMap())).thenReturn(null);
        when(dao.insertRole(anyMap())).thenReturn(NORMAL_ROLE_ID);
        stubById(NORMAL_ROLE_ID, "SALES");

        // 응답용 마지막 조회가 호출자 기준 플래그를 받는다.
        service.createRole(TENANT, payload("SALES", "영업", null, "Y"), false);
        assertThat(lastSelectRoleByIdParams()).containsEntry("excludePlatformAdmin", true);

        org.mockito.Mockito.clearInvocations(dao);
        service.updateRole(TENANT, NORMAL_ROLE_ID, payload("SALES", "영업2", "d", "Y"), false);
        assertThat(lastSelectRoleByIdParams()).containsEntry("excludePlatformAdmin", true);

        org.mockito.Mockito.clearInvocations(dao);
        service.updateRole(TENANT, NORMAL_ROLE_ID, payload("SALES", "영업2", "d", "Y"), true);
        assertThat(lastSelectRoleByIdParams()).containsEntry("excludePlatformAdmin", false);
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> lastSelectRoleByIdParams() throws Exception {
        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(dao, org.mockito.Mockito.atLeastOnce()).selectRoleById(captor.capture());
        List<Map<String, Object>> all = captor.getAllValues();
        return all.get(all.size() - 1);
    }

    @Test
    void tenantAdminLikeRoleAdminIsNotProtected() throws Exception {
        stubById(ADMIN_ROLE_ID, "ADMIN");
        assertThat(service.updateRole(TENANT, ADMIN_ROLE_ID, payload("ADMIN", "관리자", "d", "Y"))).isNotNull();
        service.requireMenuPermissionsEditable(TENANT, ADMIN_ROLE_ID, false);
    }

    @Test
    void existingValidationErrorsStayIllegalArgument() {
        assertThatThrownBy(() -> service.createRole(TENANT, payload("", "x", null, "Y")))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.createRole(TENANT, payload("A", " ", null, "Y")))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void nonPlatformListExcludesPlatformAdmin() throws Exception {
        when(dao.selectRoleList(any(SystemRoleSearchConditionVO.class)))
                .thenReturn(Collections.singletonList(role(NORMAL_ROLE_ID, "SALES")));
        List<SystemRoleVO> result = service.listRoles(TENANT, false);
        ArgumentCaptor<SystemRoleSearchConditionVO> captor = ArgumentCaptor.forClass(SystemRoleSearchConditionVO.class);
        verify(dao).selectRoleList(captor.capture());
        assertThat(captor.getValue().isExcludePlatformAdmin()).isTrue();
        assertThat(captor.getValue().getTenantId()).isEqualTo(TENANT);
        assertThat(result).hasSize(1);
        assertThat(result.get(0).getProtectedRole()).isFalse();
    }

    @Test
    void platformListShowsPlatformAdminReadOnlyFlag() throws Exception {
        when(dao.selectRoleList(any(SystemRoleSearchConditionVO.class))).thenReturn(
                Arrays.asList(role(PLATFORM_ROLE_ID, "PLATFORM_ADMIN"), role(NORMAL_ROLE_ID, "SALES")));
        List<SystemRoleVO> result = service.listRoles(TENANT, true);
        ArgumentCaptor<SystemRoleSearchConditionVO> captor = ArgumentCaptor.forClass(SystemRoleSearchConditionVO.class);
        verify(dao).selectRoleList(captor.capture());
        assertThat(captor.getValue().isExcludePlatformAdmin()).isFalse();
        assertThat(result.get(0).getProtectedRole()).isTrue();
        assertThat(result.get(1).getProtectedRole()).isFalse();
    }

    @Test
    void nonPlatformUsersOfPlatformAdminIndistinguishableFromMissing() throws Exception {
        stubById(PLATFORM_ROLE_ID, "PLATFORM_ADMIN");
        ResponseStatusException protectedEx = notFound(() -> service.listRoleUsers(TENANT, PLATFORM_ROLE_ID, false));
        ResponseStatusException missingEx = notFound(() -> service.listRoleUsers(TENANT, 999L, false));
        assertThat(protectedEx.getStatus()).isEqualTo(missingEx.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(protectedEx.getReason()).isEqualTo(missingEx.getReason());
        verify(dao, never()).selectAssignedRoleUsers(anyMap());
    }

    @Test
    void platformAdminCanReadProtectedRoleUsers() throws Exception {
        stubById(PLATFORM_ROLE_ID, "PLATFORM_ADMIN");
        when(dao.selectAssignedRoleUsers(anyMap())).thenReturn(Collections.emptyList());
        when(dao.selectUnassignedRoleUsers(anyMap())).thenReturn(Collections.emptyList());
        SystemRoleUserMapListVO result = service.listRoleUsers(TENANT, PLATFORM_ROLE_ID, true);
        assertThat(result.getAssignedUsers()).isEmpty();
    }

    // ---- PLATFORM_ADMIN 계정 보호(비플랫폼 호출자) ----

    @Test
    void assignOtherRoleToPlatformAdminAccountByNonPlatformIs403() throws Exception {
        stubById(NORMAL_ROLE_ID, "SALES");
        when(dao.countProtectedRoleHolder(anyMap())).thenReturn(1);
        SystemRoleUserAssignRequestVO req = new SystemRoleUserAssignRequestVO();
        req.setLoginId(5L);

        forbidden(() -> service.assignUserToRole(TENANT, NORMAL_ROLE_ID, req, false));

        verify(dao, never()).insertRoleUserMapping(anyMap());
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).countProtectedRoleHolder(captor.capture());
        assertThat(captor.getValue()).containsEntry("tenantId", TENANT).containsEntry("loginId", 5L)
                .containsEntry("protectedRoleCode", "PLATFORM_ADMIN");
    }

    @Test
    void assignByUserIdResolvesLoginIdBeforeTheProtectionCheck() throws Exception {
        stubById(NORMAL_ROLE_ID, "SALES");
        when(dao.selectLoginIdByUserId(anyMap())).thenReturn(5L);
        when(dao.countProtectedRoleHolder(anyMap())).thenReturn(1);
        SystemRoleUserAssignRequestVO req = new SystemRoleUserAssignRequestVO();
        req.setUserId(77L);

        forbidden(() -> service.assignUserToRole(TENANT, NORMAL_ROLE_ID, req, false));

        verify(dao, never()).insertRoleUserMapping(anyMap());
    }

    @Test
    void removeOtherRoleFromPlatformAdminAccountByNonPlatformIs403() throws Exception {
        stubById(NORMAL_ROLE_ID, "SALES");
        when(dao.countProtectedRoleHolder(anyMap())).thenReturn(1);

        forbidden(() -> service.removeUserFromRole(TENANT, NORMAL_ROLE_ID, 5L, false));

        verify(dao, never()).deleteRoleUserMapping(anyMap());
    }

    @Test
    void platformAdminMayChangeRolesOfPlatformAdminAccountsAndSkipsTheCheck() throws Exception {
        stubById(NORMAL_ROLE_ID, "SALES");
        when(dao.deleteRoleUserMapping(anyMap())).thenReturn(1);
        when(dao.selectRoleUserMappingId(anyMap())).thenReturn(null);
        SystemRoleUserAssignRequestVO req = new SystemRoleUserAssignRequestVO();
        req.setLoginId(5L);

        assertThat(service.removeUserFromRole(TENANT, NORMAL_ROLE_ID, 5L, true)).isTrue();
        assertThat(service.assignUserToRole(TENANT, NORMAL_ROLE_ID, req, true).getAssigned()).isTrue();

        verify(dao, never()).countProtectedRoleHolder(anyMap());
    }

    @Test
    void usersListExcludesPlatformAdminAccountsForNonPlatform() throws Exception {
        stubById(NORMAL_ROLE_ID, "SALES");
        when(dao.selectAssignedRoleUsers(anyMap())).thenReturn(Collections.emptyList());
        when(dao.selectUnassignedRoleUsers(anyMap())).thenReturn(Collections.emptyList());

        service.listRoleUsers(TENANT, NORMAL_ROLE_ID, false);

        ArgumentCaptor<Map<String, Object>> assigned = mapCaptor();
        ArgumentCaptor<Map<String, Object>> unassigned = mapCaptor();
        verify(dao).selectAssignedRoleUsers(assigned.capture());
        verify(dao).selectUnassignedRoleUsers(unassigned.capture());
        assertThat(assigned.getValue()).containsEntry("excludeProtectedAccounts", true)
                .containsEntry("protectedRoleCode", "PLATFORM_ADMIN");
        assertThat(unassigned.getValue()).containsEntry("excludeProtectedAccounts", true)
                .containsEntry("protectedRoleCode", "PLATFORM_ADMIN");
    }

    @Test
    void usersListForPlatformAdminDoesNotExcludeAccounts() throws Exception {
        stubById(NORMAL_ROLE_ID, "SALES");
        when(dao.selectAssignedRoleUsers(anyMap())).thenReturn(Collections.emptyList());
        when(dao.selectUnassignedRoleUsers(anyMap())).thenReturn(Collections.emptyList());

        service.listRoleUsers(TENANT, NORMAL_ROLE_ID, true);

        ArgumentCaptor<Map<String, Object>> assigned = mapCaptor();
        verify(dao).selectAssignedRoleUsers(assigned.capture());
        assertThat(assigned.getValue()).containsEntry("excludeProtectedAccounts", false);
    }

    // ---- 시스템 권한(is_system_role) 보호 ----

    private void stubSystemRole(String flag) throws Exception {
        when(dao.selectRoleById(anyMap())).thenAnswer(inv -> {
            SystemRoleVO vo = role(NORMAL_ROLE_ID, "SALES");
            vo.setIsSystemRole(flag);
            return vo;
        });
    }

    private SystemRoleSaveRequestVO systemPayload(String flag) {
        SystemRoleSaveRequestVO p = payload("SALES", "영업", "d", "Y");
        p.setIsSystemRole(flag);
        return p;
    }

    @Test
    void nonPlatformCannotCreateSystemRole() throws Exception {
        forbidden(() -> service.createRole(TENANT, systemPayload("Y"), false));
        verify(dao, never()).insertRole(anyMap());
    }

    @Test
    void nonPlatformCannotUpdateSystemRole() throws Exception {
        stubSystemRole("Y");
        forbidden(() -> service.updateRole(TENANT, NORMAL_ROLE_ID, systemPayload(null), false));
        forbidden(() -> service.updateRole(TENANT, NORMAL_ROLE_ID, systemPayload("N"), false));
        verify(dao, never()).updateRole(anyMap());
    }

    @Test
    void nonPlatformCannotMarkRoleAsSystem() throws Exception {
        stubSystemRole("N");
        forbidden(() -> service.updateRole(TENANT, NORMAL_ROLE_ID, systemPayload("Y"), false));
        verify(dao, never()).updateRole(anyMap());
    }

    @Test
    void platformAdminSetsSystemFlagAndOmittedFlagKeepsStoredValue() throws Exception {
        when(dao.selectRoleIdByCode(anyMap())).thenReturn(null);
        when(dao.insertRole(anyMap())).thenReturn(NORMAL_ROLE_ID);
        stubSystemRole("Y");
        ArgumentCaptor<Map<String, Object>> created = mapCaptor();
        service.createRole(TENANT, systemPayload("Y"), true);
        verify(dao).insertRole(created.capture());
        assertThat(created.getValue()).containsEntry("isSystemRole", "Y");

        ArgumentCaptor<Map<String, Object>> updated = mapCaptor();
        service.updateRole(TENANT, NORMAL_ROLE_ID, systemPayload(null), true);
        verify(dao).updateRole(updated.capture());
        assertThat(updated.getValue()).containsEntry("isSystemRole", "Y");
    }

    @Test
    void systemRoleUserMappingStaysAllowedForNonPlatform() throws Exception {
        stubSystemRole("Y");
        when(dao.deleteRoleUserMapping(anyMap())).thenReturn(1);
        assertThat(service.removeUserFromRole(TENANT, NORMAL_ROLE_ID, 5L, false)).isTrue();
        service.requireMenuPermissionsEditable(TENANT, NORMAL_ROLE_ID, false);
    }

        @SuppressWarnings("unchecked")
    private static ArgumentCaptor<Map<String, Object>> mapCaptor() {
        return ArgumentCaptor.forClass((Class<Map<String, Object>>) (Class<?>) Map.class);
    }

    private ResponseStatusException notFound(ThrowingCallable call) {
        Throwable thrown = org.assertj.core.api.Assertions.catchThrowable(call);
        assertThat(thrown).isInstanceOf(ResponseStatusException.class);
        return (ResponseStatusException) thrown;
    }
}
