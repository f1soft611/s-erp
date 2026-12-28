package egovframework.let.system.roles.service.impl;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.system.protection.PlatformAdminGuard;
import egovframework.let.system.roles.domain.model.SystemRoleSaveRequestVO;
import egovframework.let.system.roles.domain.model.SystemRoleSearchConditionVO;
import egovframework.let.system.roles.domain.model.SystemRoleUserAssignRequestVO;
import egovframework.let.system.roles.domain.model.SystemRoleUserMapListVO;
import egovframework.let.system.roles.domain.model.SystemRoleUserVO;
import egovframework.let.system.roles.domain.model.SystemRoleVO;
import egovframework.let.system.roles.domain.repository.SystemRoleDAO;
import egovframework.let.system.roles.service.SystemRoleService;

/**
 * 역할 관리를 위한 서비스 구현 클래스
 * @author S-ERP
 * @since 2026.08.31
 * @version 1.0
 */
@Service("systemRoleService")
public class SystemRoleServiceImpl extends EgovAbstractServiceImpl implements SystemRoleService {

    private static final String PROTECTED_ROLE_MESSAGE = "플랫폼 관리자 역할은 변경할 수 없습니다.";
    private static final String PROTECTED_ACCOUNT_MESSAGE = "플랫폼 관리자 계정은 변경할 수 없습니다.";
    private static final String RESERVED_CODE_MESSAGE = "플랫폼 관리자 역할 코드는 사용할 수 없습니다.";

    private static final String SYSTEM_ROLE_MESSAGE = "시스템 권한은 플랫폼 관리자만 편집할 수 있습니다.";

    private final SystemRoleDAO systemRoleDAO;

    public SystemRoleServiceImpl(SystemRoleDAO systemRoleDAO) {
        this.systemRoleDAO = systemRoleDAO;
    }

    @Override
    public List<SystemRoleVO> listRoles(Long tenantId, boolean platformAdmin) throws Exception {
        SystemRoleSearchConditionVO condition = new SystemRoleSearchConditionVO();
        condition.setTenantId(tenantId);
        condition.setExcludePlatformAdmin(!platformAdmin);
        List<SystemRoleVO> roles = systemRoleDAO.selectRoleList(condition);
        if (roles != null) {
            for (SystemRoleVO role : roles) {
                markProtected(role);
            }
        }
        return roles;
    }

    @Override
    @Transactional
    public SystemRoleVO createRole(Long tenantId, SystemRoleSaveRequestVO payload) throws Exception {
        return createRole(tenantId, payload, false);
    }

    @Override
    @Transactional
    public SystemRoleVO createRole(Long tenantId, SystemRoleSaveRequestVO payload, boolean platformAdmin)
            throws Exception {
        if (!StringUtils.hasText(payload.getRoleCode())) {
            throw new IllegalArgumentException("역할 코드는 필수입니다.");
        }
        if (!StringUtils.hasText(payload.getRoleNm())) {
            throw new IllegalArgumentException("역할명은 필수입니다.");
        }

        requireNotReservedCode(payload.getRoleCode());
        if (isYes(payload.getIsSystemRole())) {
            requirePlatformAdminForSystemRole(platformAdmin);
        }
        validateRoleCodeDuplication(tenantId, payload.getRoleCode().trim(), null);

        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("roleCode", payload.getRoleCode().trim());
        params.put("roleNm", payload.getRoleNm().trim());
        params.put("roleDc", payload.getRoleDc());
        params.put("useAt", "N".equalsIgnoreCase(payload.getUseAt()) ? "N" : "Y");
        params.put("isSystemRole", isYes(payload.getIsSystemRole()) ? "Y" : "N");

        Long newId = systemRoleDAO.insertRole(params);
        return findByIdOrThrow(tenantId, newId, !platformAdmin);
    }

    @Override
    @Transactional
    public SystemRoleVO updateRole(Long tenantId, Long roleId, SystemRoleSaveRequestVO payload) throws Exception {
        return updateRole(tenantId, roleId, payload, false);
    }

    @Override
    @Transactional
    public SystemRoleVO updateRole(Long tenantId, Long roleId, SystemRoleSaveRequestVO payload,
            boolean platformAdmin) throws Exception {
        if (!StringUtils.hasText(payload.getRoleNm())) {
            throw new IllegalArgumentException("역할명은 필수입니다.");
        }

        SystemRoleVO existing = findByIdOrThrow(tenantId, roleId);
        requireNotProtected(existing);
        requireNotReservedCode(payload.getRoleCode());
        if (isYes(existing.getIsSystemRole()) || isYes(payload.getIsSystemRole())) {
            requirePlatformAdminForSystemRole(platformAdmin);
        }
        String nextSystemRole = payload.getIsSystemRole() == null
                ? existing.getIsSystemRole()
                : payload.getIsSystemRole();
        String nextUseAt = "N".equalsIgnoreCase(payload.getUseAt()) ? "N" : "Y";

        Map<String, Object> params = new HashMap<>();
        params.put("roleId", roleId);
        params.put("tenantId", tenantId);
        params.put("roleNm", payload.getRoleNm().trim());
        params.put("roleDc", payload.getRoleDc());
        params.put("useAt", nextUseAt);
        params.put("isSystemRole", isYes(nextSystemRole) ? "Y" : "N");
        systemRoleDAO.updateRole(params);

        return findByIdOrThrow(tenantId, roleId, !platformAdmin);
    }

    @Override
    public SystemRoleUserMapListVO listRoleUsers(Long tenantId, Long roleId, boolean platformAdmin) throws Exception {
        SystemRoleVO role = findByIdOrThrow(tenantId, roleId);
        if (!platformAdmin && Boolean.TRUE.equals(role.getProtectedRole())) {
            // 비플랫폼 호출자에게는 보호 역할이 없는 것과 같은 응답을 준다.
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "역할을 찾을 수 없습니다.");
        }

        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("roleId", roleId);
        // 비플랫폼 호출자에게 PLATFORM_ADMIN 역할 보유 계정은 목록에 나타나지 않는다.
        params.put("excludeProtectedAccounts", !platformAdmin);
        params.put("protectedRoleCode", PlatformAdminGuard.PLATFORM_ADMIN_ROLE);

        List<SystemRoleUserVO> assignedUsers = systemRoleDAO.selectAssignedRoleUsers(params);
        List<SystemRoleUserVO> unassignedUsers = systemRoleDAO.selectUnassignedRoleUsers(params);

        for (SystemRoleUserVO user : assignedUsers) {
            user.setAssigned(Boolean.TRUE);
        }
        for (SystemRoleUserVO user : unassignedUsers) {
            user.setAssigned(Boolean.FALSE);
        }

        return new SystemRoleUserMapListVO(assignedUsers, unassignedUsers);
    }

    @Override
    @Transactional
    public SystemRoleUserVO assignUserToRole(Long tenantId, Long roleId, SystemRoleUserAssignRequestVO payload,
            boolean platformAdmin) throws Exception {
        if (payload == null || (payload.getLoginId() == null && payload.getUserId() == null)) {
            throw new IllegalArgumentException("사용자를 선택해야 합니다.");
        }

        requireNotProtected(findByIdOrThrow(tenantId, roleId));

        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("roleId", roleId);
        params.put("loginId", payload.getLoginId());
        params.put("userId", payload.getUserId());

        Long targetLoginId = resolveLoginId(params);
        if (targetLoginId == null) {
            throw new IllegalArgumentException("사용자를 찾을 수 없습니다.");
        }
        requireAccountEditable(tenantId, targetLoginId, platformAdmin);

        Long mappedId = systemRoleDAO.selectRoleUserMappingId(params);
        if (mappedId != null) {
            throw new IllegalArgumentException("이미 해당 역할에 연결된 사용자입니다.");
        }

        params.put("loginId", targetLoginId);
        systemRoleDAO.insertRoleUserMapping(params);

        SystemRoleUserVO user = systemRoleDAO.selectAssignedUserByLoginId(params);
        if (user == null) {
            user = new SystemRoleUserVO();
            user.setLoginId(targetLoginId);
            user.setAssigned(Boolean.TRUE);
        }
        user.setAssigned(Boolean.TRUE);
        return user;
    }

    @Override
    @Transactional
    public boolean removeUserFromRole(Long tenantId, Long roleId, Long loginId, boolean platformAdmin)
            throws Exception {
        if (loginId == null) {
            throw new IllegalArgumentException("로그인 ID는 필수입니다.");
        }

        requireNotProtected(findByIdOrThrow(tenantId, roleId));
        requireAccountEditable(tenantId, loginId, platformAdmin);

        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("roleId", roleId);
        params.put("loginId", loginId);
        return systemRoleDAO.deleteRoleUserMapping(params) > 0;
    }

    @Override
    public void requireMenuPermissionsEditable(Long tenantId, Long roleId, boolean platformAdmin) throws Exception {
        if (roleId == null) {
            return;
        }
        SystemRoleVO role = findByIdOrThrow(tenantId, roleId);
        if (!platformAdmin) {
            requireNotProtected(role);
        }
    }

    /** 비플랫폼 호출자는 PLATFORM_ADMIN 역할 보유 계정의 역할 연결을 바꿀 수 없다(403). */
    private void requireAccountEditable(Long tenantId, Long loginId, boolean platformAdmin) throws Exception {
        if (platformAdmin) {
            return;
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("loginId", loginId);
        params.put("protectedRoleCode", PlatformAdminGuard.PLATFORM_ADMIN_ROLE);
        if (systemRoleDAO.countProtectedRoleHolder(params) > 0) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, PROTECTED_ACCOUNT_MESSAGE);
        }
    }

    private void markProtected(SystemRoleVO role) {
        role.setProtectedRole(PlatformAdminGuard.isPlatformAdminRole(role.getRoleCode()));
    }

    /** 저장된 role_code로 보호 대상을 판정한다. 보호 대상이면 누구에게나 403. */
    private void requireNotProtected(SystemRoleVO role) {
        if (PlatformAdminGuard.isPlatformAdminRole(role.getRoleCode())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, PROTECTED_ROLE_MESSAGE);
        }
    }

    private static boolean isYes(String value) {
        return "Y".equalsIgnoreCase(value);
    }

    /** 시스템 권한의 정의(지정·해제·수정)는 플랫폼 관리자만 바꾼다. */
    private void requirePlatformAdminForSystemRole(boolean platformAdmin) {
        if (!platformAdmin) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, SYSTEM_ROLE_MESSAGE);
        }
    }

    /** 입력 코드는 trim + 대소문자 무시로 예약 코드를 판정한다. */
    private void requireNotReservedCode(String roleCode) {
        if (roleCode != null
                && PlatformAdminGuard.PLATFORM_ADMIN_ROLE.equalsIgnoreCase(roleCode.trim())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, RESERVED_CODE_MESSAGE);
        }
    }

    private Long resolveLoginId(Map<String, Object> params) throws Exception {
        if (params.get("loginId") != null) {
            return Long.valueOf(params.get("loginId").toString());
        }
        if (params.get("userId") != null) {
            return systemRoleDAO.selectLoginIdByUserId(params);
        }
        return null;
    }

    private SystemRoleVO findByIdOrThrow(Long tenantId, Long roleId) throws Exception {
        return findByIdOrThrow(tenantId, roleId, false);
    }

    /**
     * @param excludePlatformAdmin true이면 사용자 수에서 PLATFORM_ADMIN 보유 계정을 뺀다(역할 목록과 같은 기준).
     */
    private SystemRoleVO findByIdOrThrow(Long tenantId, Long roleId, boolean excludePlatformAdmin) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("roleId", roleId);
        params.put("tenantId", tenantId);
        params.put("excludePlatformAdmin", excludePlatformAdmin);
        SystemRoleVO role = systemRoleDAO.selectRoleById(params);
        if (role == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "역할을 찾을 수 없습니다.");
        }
        markProtected(role);
        return role;
    }

    private void validateRoleCodeDuplication(Long tenantId, String roleCode, Long excludeId) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("roleCode", roleCode);
        Long existingId = systemRoleDAO.selectRoleIdByCode(params);
        if (existingId != null && (excludeId == null || !excludeId.equals(existingId))) {
            throw new IllegalArgumentException("이미 사용 중인 역할 코드입니다.");
        }
    }
}
