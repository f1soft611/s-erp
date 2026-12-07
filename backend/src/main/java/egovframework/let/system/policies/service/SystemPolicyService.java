package egovframework.let.system.policies.service;

import java.util.List;
import java.util.Map;

import egovframework.let.system.policies.domain.model.LoginLockPolicyVO;
import egovframework.let.system.policies.domain.model.SystemPolicyHistoryVO;
import egovframework.let.system.policies.domain.model.SystemPolicySaveRequestVO;
import egovframework.let.system.policies.domain.model.SystemPolicyUserVO;
import egovframework.let.system.policies.domain.model.SystemPolicyVO;

/**
 * 현재 테넌트 시스템 정책 관리 서비스
 * @author S-ERP
 * @since 2026.11.05
 * @version 1.0
 */
public interface SystemPolicyService {

    /** 플랫폼 관리자 기준(platform_only_at 정책 포함) 전체 목록. */
    default List<SystemPolicyVO> listPolicies(Long tenantId) throws Exception {
        return listPolicies(tenantId, true);
    }

    /** platformAdmin 이 false 이면 platform_only_at='Y' 정책은 목록에서 제외하고 platformOnlyAt 값도 응답에 담지 않는다. */
    List<SystemPolicyVO> listPolicies(Long tenantId, boolean platformAdmin) throws Exception;

    /** 모듈 코드(대문자) → 그리드 소수점 자릿수. GRID_DECIMAL_{MODULE_CODE} NUMBER 정책만 반영한다. */
    Map<String, Map<String, Object>> getGridDecimals(Long tenantId) throws Exception;

    /** 거래명세서 발행 방식(AUTO/MANUAL). 정책이 없거나 값이 올바르지 않으면 MANUAL. */
    String getStatementIssueMode(Long tenantId) throws Exception;

    /** 로그인 실패 잠금 정책. 정책 행이 없거나 값이 올바르지 않으면 미사용(기준 횟수 5)으로 본다. */
    LoginLockPolicyVO getLoginLockPolicy(Long tenantId) throws Exception;

    /** 내 정보 사진 변경 정책(SELF 본인 허용 / ADMIN_ONLY 관리자만). 정책이 없거나 값이 올바르지 않으면 SELF. */
    String getProfilePhotoEditMode(Long tenantId) throws Exception;

    /** WMS(창고 Location) 사용 여부. 정책 WAREHOUSE_MANAGE_LOCATION 값이 true일 때만 true. 행이 없거나 다른 값이면 false. */
    boolean isWarehouseLocationEnabled(Long tenantId) throws Exception;

    /** 재고마감 기준(정책 STOCK_CLOSING_TYPE): day / month / year. 정책이 없거나 값이 올바르지 않으면 month. */
    String getStockClosingType(Long tenantId) throws Exception;

    SystemPolicyVO createPolicy(Long tenantId, Long actorId, SystemPolicySaveRequestVO request) throws Exception;

    /** 플랫폼 관리자 기준 수정(정의 변경 포함). */
    default SystemPolicyVO updatePolicy(Long tenantId, Long actorId, Long policyId, SystemPolicySaveRequestVO request)
            throws Exception {
        return updatePolicy(tenantId, actorId, policyId, request, true);
    }

    /**
     * platformAdmin 이 false 이면 platform_only_at='Y' 정책은 없는 정책과 같은 404 로 처리하고, 정의 필드 변경 시도는
     * 403 으로 거절하며 값(value)·version 만 반영한다.
     */
    SystemPolicyVO updatePolicy(Long tenantId, Long actorId, Long policyId, SystemPolicySaveRequestVO request,
            boolean platformAdmin) throws Exception;

    void deletePolicy(Long tenantId, Long actorId, Long policyId, Integer version) throws Exception;

    /** 플랫폼 관리자 기준 이력. */
    default List<SystemPolicyHistoryVO> listHistory(Long tenantId, Long policyId) throws Exception {
        return listHistory(tenantId, policyId, true);
    }

    /** platformAdmin 이 false 이면 platform_only_at='Y' 정책의 이력은 없는 정책처럼 빈 목록이다. */
    List<SystemPolicyHistoryVO> listHistory(Long tenantId, Long policyId, boolean platformAdmin) throws Exception;

    List<SystemPolicyUserVO> searchUsers(Long tenantId, String keyword) throws Exception;
}