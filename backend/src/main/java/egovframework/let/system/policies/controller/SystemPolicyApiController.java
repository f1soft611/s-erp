package egovframework.let.system.policies.controller;

import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.system.policies.domain.model.SystemPolicySaveRequestVO;
import egovframework.let.system.policies.service.SystemPolicyService;
import egovframework.let.system.protection.MenuPermissionGuard;
import egovframework.let.system.protection.PlatformAdminGuard;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/**
 * 현재 테넌트 시스템 정책 관리 컨트롤러. 플랫폼 관리자는 전체 관리, 그 외 사용자는 정책관리 메뉴 권한으로 일반 정책 값만 조회·수정한다.
 * @author S-ERP
 * @since 2026.11.05
 * @version 1.0
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/system/policies")
@Tag(name = "SystemPolicyApiController", description = "시스템 정책 관리")
public class SystemPolicyApiController {

    private static final String POLICY_MENU_PATH = "/settings/system/policies";

    private final ResultVoHelper resultVoHelper;
    private final SystemPolicyService systemPolicyService;
    private final MenuPermissionGuard menuPermissionGuard;

    @Operation(summary = "시스템 정책 목록 조회", security = { @SecurityRequirement(name = "Authorization") })
    @GetMapping
    public ResultVO listPolicies(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        boolean platformAdmin = authorize(user, MenuPermissionGuard.Action.READ);
        return result("resultList", systemPolicyService.listPolicies(user.getTenantId(), platformAdmin), null);
    }

    @Operation(summary = "모듈별 그리드 소수점 정책 조회", security = { @SecurityRequirement(name = "Authorization") })
    @GetMapping("/grid-decimals")
    public ResultVO gridDecimals(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        if (user == null || user.getTenantId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "로그인이 필요합니다.");
        }
        return result("item", systemPolicyService.getGridDecimals(user.getTenantId()), null);
    }

    @Operation(summary = "시스템 정책 등록", security = { @SecurityRequirement(name = "Authorization") })
    @PostMapping
    public ResultVO createPolicy(@RequestBody SystemPolicySaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        PlatformAdminGuard.requirePlatformAdmin(user);
        Long actorId = resolveActor(user);
        return result("item", systemPolicyService.createPolicy(user.getTenantId(), actorId, payload),
                "정책이 등록되었습니다.");
    }

    @Operation(summary = "시스템 정책 수정", security = { @SecurityRequirement(name = "Authorization") })
    @PutMapping("/{policyId}")
    public ResultVO updatePolicy(@PathVariable("policyId") Long policyId, @RequestBody SystemPolicySaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        boolean platformAdmin = authorize(user, MenuPermissionGuard.Action.UPDATE);
        Long actorId = resolveActor(user);
        return result("item", systemPolicyService.updatePolicy(user.getTenantId(), actorId, policyId, payload, platformAdmin),
                "정책이 저장되었습니다.");
    }

    @Operation(summary = "시스템 정책 삭제", security = { @SecurityRequirement(name = "Authorization") })
    @DeleteMapping("/{policyId}")
    public ResultVO deletePolicy(@PathVariable("policyId") Long policyId,
            @RequestParam(value = "version", required = false) Integer version,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        PlatformAdminGuard.requirePlatformAdmin(user);
        Long actorId = resolveActor(user);
        if (version == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "삭제 기준 버전이 필요합니다.");
        }
        systemPolicyService.deletePolicy(user.getTenantId(), actorId, policyId, version);
        return result(null, null, "정책이 삭제되었습니다.");
    }

    @Operation(summary = "시스템 정책 변경 이력 조회", security = { @SecurityRequirement(name = "Authorization") })
    @GetMapping("/{policyId}/history")
    public ResultVO listHistory(@PathVariable("policyId") Long policyId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        boolean platformAdmin = authorize(user, MenuPermissionGuard.Action.READ);
        return result("resultList", systemPolicyService.listHistory(user.getTenantId(), policyId, platformAdmin), null);
    }

    @Operation(summary = "USER_LIST 정책 사용자 검색", security = { @SecurityRequirement(name = "Authorization") })
    @GetMapping("/users")
    public ResultVO searchUsers(@RequestParam(value = "keyword", required = false) String keyword,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        PlatformAdminGuard.requirePlatformAdmin(user);
        return result("resultList", systemPolicyService.searchUsers(user.getTenantId(), keyword), null);
    }

    private ResultVO result(String key, Object value, String message) {
        Map<String, Object> resultMap = new HashMap<String, Object>();
        if (key != null) {
            resultMap.put(key, value);
        }
        if (message != null) {
            resultMap.put("message", message);
        }
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    /**
     * 플랫폼 관리자는 메뉴 권한 확인 없이 전체 접근, 그 외 사용자는 정책관리 메뉴의 해당 권한이 있어야 한다.
     * 반환값은 플랫폼 관리자 여부이며 서비스가 플랫폼 전용 정책 노출 제한(excludePlatformOnly)에 쓴다. 요청 파라미터로는 정할 수 없다.
     */
    private boolean authorize(LoginVO user, MenuPermissionGuard.Action action) throws Exception {
        if (PlatformAdminGuard.isPlatformAdmin(user)) {
            PlatformAdminGuard.requirePlatformAdmin(user);
            return true;
        }
        menuPermissionGuard.require(user, POLICY_MENU_PATH, action);
        return false;
    }

    private Long resolveActor(LoginVO user) {
        try {
            return Long.valueOf(user.getUniqId().trim());
        } catch (RuntimeException ex) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "사용자 정보를 확인할 수 없습니다.");
        }
    }
}