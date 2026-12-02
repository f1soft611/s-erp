package egovframework.let.system.menus.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.system.menus.domain.model.SystemMenuSearchConditionVO;
import egovframework.let.system.menus.domain.model.SystemMenuVO;

/**
 * 메뉴 관리를 위한 데이터 접근 클래스
 * @author S-ERP
 * @since 2026.08.31
 * @version 1.0
 */
@Repository("systemMenuDAO")
public class SystemMenuDAO extends EgovAbstractMapper {

    /**
     * 메뉴 목록을 조회한다.
     */
    public List<SystemMenuVO> selectMenuList(SystemMenuSearchConditionVO condition) throws Exception {
        return selectList("SystemMenuDAO.selectMenuList", condition);
    }

    /**
     * 테넌트 기준 사용중인 메뉴 전체(모듈 정보 포함)를 조회한다. 사용자 메뉴 트리 구성용.
     */
    public List<SystemMenuVO> selectActiveMenusForTenant(Long tenantId) throws Exception {
        return selectList("SystemMenuDAO.selectActiveMenusForTenant", tenantId);
    }

    /**
     * 납품계획 메뉴 표시를 위한 tenant 운영모드를 조회한다.
     */
    public String selectTenantDeliveryPlanMode(Long tenantId) throws Exception {
        return selectOne("SystemMenuDAO.selectTenantDeliveryPlanMode", tenantId);
    }

    /**
     * 메뉴 단건을 조회한다.
     */
    public SystemMenuVO selectMenuById(Map<String, Object> params) throws Exception {
        return selectOne("SystemMenuDAO.selectMenuById", params);
    }

    /**
     * 같은 테넌트 내 메뉴 코드 존재 여부를 조회한다.
     */
    public Long selectMenuIdByCode(Map<String, Object> params) throws Exception {
        return selectOne("SystemMenuDAO.selectMenuIdByCode", params);
    }

    /**
     * 메뉴를 등록한다.
     */
    public Long insertMenu(Map<String, Object> payload) throws Exception {
        return selectOne("SystemMenuDAO.insertMenu", payload);
    }

    /**
     * 메뉴를 수정한다.
     */
    public void updateMenu(Map<String, Object> payload) throws Exception {
        update("SystemMenuDAO.updateMenu", payload);
    }

    /**
     * 메뉴를 삭제한다.
     */
    public void deleteMenu(Map<String, Object> params) throws Exception {
        delete("SystemMenuDAO.deleteMenu", params);
    }

    /**
     * 메뉴에 연결된 게시판 유형(tb_board_type) 개수를 조회한다.
     * tb_board_type.menu_id 는 ON DELETE RESTRICT 로 메뉴를 참조하므로 연결된 메뉴는 삭제할 수 없다.
     */
    public int countBoardTypes(Long menuId) throws Exception {
        Integer count = selectOne("SystemMenuDAO.countBoardTypes", menuId);
        return count == null ? 0 : count;
    }

    /**
     * 하위 메뉴 개수를 조회한다.
     */
    public int countChildMenus(Map<String, Object> params) throws Exception {
        Integer count = selectOne("SystemMenuDAO.countChildMenus", params);
        return count == null ? 0 : count;
    }

    /**
     * 메뉴에 연결된 활성 권한 코드를 조회한다.
     */
    public List<String> selectMenuPermissionCodes(Long menuId) throws Exception {
        return selectList("SystemMenuDAO.selectMenuPermissionCodes", menuId);
    }

    /**
     * 플랫폼 전용 모듈에 속한 메뉴인지 건수로 확인한다(0 또는 1).
     */
    public int countPlatformOnlyMenu(Map<String, Object> params) throws Exception {
        Integer count = selectOne("SystemMenuDAO.countPlatformOnlyMenu", params);
        return count == null ? 0 : count;
    }

    /**
     * 요청 권한 코드 중 플랫폼 전용 코드 개수를 조회한다.
     */
    public int countPlatformOnlyPermissionCodes(List<String> permissionCodes) throws Exception {
        Integer count = selectOne("SystemMenuDAO.countPlatformOnlyPermissionCodes", permissionCodes);
        return count == null ? 0 : count;
    }

    /**
     * 메뉴 목록 조건에 해당하는 활성 권한 코드를 일괄 조회한다.
     */
    public List<Map<String, Object>> selectMenuPermissionCodeRows(SystemMenuSearchConditionVO condition)
            throws Exception {
        return selectList("SystemMenuDAO.selectMenuPermissionCodeRows", condition);
    }

    /**
     * 선택 역할 기준 메뉴 권한 코드를 일괄 조회한다.
     */
    public List<Map<String, Object>> selectRoleMenuPermissionCodeRows(SystemMenuSearchConditionVO condition)
            throws Exception {
        return selectList("SystemMenuDAO.selectRoleMenuPermissionCodeRows", condition);
    }

    /**
     * 로그인 계정에 할당된 모든 역할 ID를 조회한다.
     */
    public List<Long> selectRoleIdsByUserAccount(Long tenantId, String loginCode) throws Exception {
        Map<String, Object> params = new java.util.HashMap<>();
        params.put("tenantId", tenantId);
        params.put("loginCode", loginCode);
        return selectList("SystemMenuDAO.selectRoleIdsByUserAccount", params);
    }

    /**
     * 로그인 계정에 할당된 모든 역할 코드를 조회한다.
     */
    public List<String> selectRoleCodesByUserAccount(Long tenantId, String loginCode) throws Exception {
        Map<String, Object> params = new java.util.HashMap<>();
        params.put("tenantId", tenantId);
        params.put("loginCode", loginCode);
        return selectList("SystemMenuDAO.selectRoleCodesByUserAccount", params);
    }

    /**
     * 메뉴의 권한 매핑을 모두 삭제한다.
     */
    public void deleteMenuPermissions(Long menuId) throws Exception {
        delete("SystemMenuDAO.deleteMenuPermissions", menuId);
    }

    /**
     * 노출 대상 역할(해당 테넌트에 존재하고 PLATFORM_ADMIN 이 아님)인지 건수로 확인한다(0 또는 1).
     */
    public int countVisibleRole(Map<String, Object> params) throws Exception {
        Integer count = selectOne("SystemMenuDAO.countVisibleRole", params);
        return count == null ? 0 : count;
    }

    /**
     * 역할별 메뉴 권한 매핑을 삭제한다. excludePlatformOnly 이면 플랫폼 전용 권한 코드 매핑은 남긴다.
     */
    public void deleteRoleMenuPermissions(Long roleId, Long menuId, boolean excludePlatformOnly) throws Exception {
        Map<String, Object> params = new java.util.HashMap<>();
        params.put("roleId", roleId);
        params.put("menuId", menuId);
        params.put("excludePlatformOnly", excludePlatformOnly);
        delete("SystemMenuDAO.deleteRoleMenuPermissions", params);
    }

    /**
     * 검증된 권한 코드로 메뉴 권한 매핑을 등록한다.
     */
    public void insertMenuPermissions(Long menuId, List<String> permissionCodes) throws Exception {
        Map<String, Object> params = new java.util.HashMap<>();
        params.put("menuId", menuId);
        params.put("permissionCodes", permissionCodes);
        insert("SystemMenuDAO.insertMenuPermissions", params);
    }

    /**
     * 역할별 메뉴 권한 매핑을 등록한다.
     */
    public void insertRoleMenuPermissions(Long roleId, Long menuId, List<String> permissionCodes) throws Exception {
        Map<String, Object> params = new java.util.HashMap<>();
        params.put("roleId", roleId);
        params.put("menuId", menuId);
        params.put("permissionCodes", permissionCodes);
        insert("SystemMenuDAO.insertRoleMenuPermissions", params);
    }

    /**
     * 요청한 권한 코드 중 활성 상태인 코드 개수를 조회한다.
     */
    public int countActivePermissionCodes(List<String> permissionCodes) throws Exception {
        Integer count = selectOne("SystemMenuDAO.countActivePermissionCodes", permissionCodes);
        return count == null ? 0 : count;
    }
}
