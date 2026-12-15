package egovframework.let.system.roles.service;

import java.util.List;

import egovframework.let.system.roles.domain.model.SystemRoleSaveRequestVO;
import egovframework.let.system.roles.domain.model.SystemRoleUserAssignRequestVO;
import egovframework.let.system.roles.domain.model.SystemRoleUserMapListVO;
import egovframework.let.system.roles.domain.model.SystemRoleUserVO;
import egovframework.let.system.roles.domain.model.SystemRoleVO;

/**
 * 역할 관리를 위한 서비스 인터페이스 클래스
 * @author S-ERP
 * @since 2026.08.31
 * @version 1.0
 */
public interface SystemRoleService {

    /**
     * 테넌트 기준 역할 목록을 조회한다. 플랫폼 관리자가 아니면 PLATFORM_ADMIN 역할을 제외한다.
     *
     * @param tenantId
     * @param platformAdmin 호출자가 플랫폼 관리자인지 여부
     * @exception Exception
     */
    List<SystemRoleVO> listRoles(Long tenantId, boolean platformAdmin) throws Exception;

    /**
     * 역할을 등록한다.
     *
     * @param tenantId
     * @param payload
     * @exception Exception
     */
    SystemRoleVO createRole(Long tenantId, SystemRoleSaveRequestVO payload) throws Exception;

    /**
     * 역할을 등록한다. 응답의 사용자 수는 호출자 기준(비플랫폼 호출자는 보호 계정 제외)으로 계산한다.
     */
    SystemRoleVO createRole(Long tenantId, SystemRoleSaveRequestVO payload, boolean platformAdmin) throws Exception;

    /**
     * 역할을 수정한다. PLATFORM_ADMIN 역할은 누구도 수정할 수 없고, 다른 역할을 PLATFORM_ADMIN 코드로 바꿀 수도 없다(403).
     *
     * @param tenantId
     * @param roleId
     * @param payload
     * @exception Exception
     */
    SystemRoleVO updateRole(Long tenantId, Long roleId, SystemRoleSaveRequestVO payload) throws Exception;

    /**
     * 역할을 수정한다. 응답의 사용자 수는 호출자 기준(비플랫폼 호출자는 보호 계정 제외)으로 계산한다.
     */
    SystemRoleVO updateRole(Long tenantId, Long roleId, SystemRoleSaveRequestVO payload, boolean platformAdmin)
            throws Exception;

    /**
     * 특정 역할에 대해 할당/미할당 사용자 목록을 조회한다. 비플랫폼 호출자에게 PLATFORM_ADMIN 역할은 없는 역할처럼 취급하고,
     * PLATFORM_ADMIN 역할 보유 계정은 목록에서 제외한다.
     */
    SystemRoleUserMapListVO listRoleUsers(Long tenantId, Long roleId, boolean platformAdmin) throws Exception;

    /**
     * 역할 메뉴 권한 변경 가능 여부를 확인한다. PLATFORM_ADMIN 역할은 플랫폼 관리자만 변경할 수 있고 그 외에는 403(ResponseStatusException)이다.
     */
    void requireMenuPermissionsEditable(Long tenantId, Long roleId, boolean platformAdmin) throws Exception;

    /**
     * 역할에 사용자를 연결한다. 비플랫폼 호출자가 PLATFORM_ADMIN 역할 보유 계정에 어떤 역할이든 연결하면 403 이다.
     */
    SystemRoleUserVO assignUserToRole(Long tenantId, Long roleId, SystemRoleUserAssignRequestVO payload,
            boolean platformAdmin) throws Exception;

    /**
     * 역할에서 사용자를 연결 해제한다. 비플랫폼 호출자가 PLATFORM_ADMIN 역할 보유 계정의 역할을 해제하면 403 이다.
     */
    boolean removeUserFromRole(Long tenantId, Long roleId, Long loginId, boolean platformAdmin) throws Exception;
}
