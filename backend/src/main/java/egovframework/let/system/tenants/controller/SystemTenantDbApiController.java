package egovframework.let.system.tenants.controller;

import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.system.protection.MenuPermissionGuard;
import egovframework.let.system.protection.PlatformAdminGuard;
import egovframework.let.system.tenants.domain.model.TenantCreateRequestVO;
import egovframework.let.system.tenants.service.SystemTenantDbService;
import egovframework.let.system.tenants.service.TenantDbCreationService;
import egovframework.let.system.tenants.service.TenantMigrationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/** 테넌트별 DB 정보 조회·생성(플랫폼 관리자 전용). */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/system/tenant-databases")
@Tag(name = "SystemTenantDbApiController", description = "테넌트 DB 정보")
public class SystemTenantDbApiController {

    private static final String MENU_PATH = "/settings/platform/tenants";

    private final ResultVoHelper resultVoHelper;
    private final MenuPermissionGuard menus;
    private final SystemTenantDbService systemTenantDbService;
    private final TenantDbCreationService tenantDbCreationService;
    private final TenantMigrationService tenantMigrationService;

    @Operation(summary = "테넌트 DB 목록 조회", security = { @SecurityRequirement(name = "Authorization") },
            tags = { "SystemTenantDbApiController" })
    @GetMapping
    public ResultVO list(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        PlatformAdminGuard.requirePlatformAdmin(user);
        menus.require(user, MENU_PATH, MenuPermissionGuard.Action.READ);
        Map<String, Object> resultMap = new HashMap<>();
        resultMap.put("resultList", systemTenantDbService.listTenantDbs());
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    @Operation(summary = "테넌트 DB 상세 조회", security = { @SecurityRequirement(name = "Authorization") },
            tags = { "SystemTenantDbApiController" })
    @GetMapping("/{tenantId}")
    public ResultVO detail(@PathVariable Long tenantId, @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user)
            throws Exception {
        require(user, MenuPermissionGuard.Action.READ);
        return item(tenantDbCreationService.detail(tenantId));
    }

    @Operation(summary = "테넌트 DB 생성", security = { @SecurityRequirement(name = "Authorization") },
            tags = { "SystemTenantDbApiController" })
    @PostMapping
    public ResultVO create(@RequestBody TenantCreateRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        require(user, MenuPermissionGuard.Action.CREATE);
        return item(tenantDbCreationService.create(request, actorId(user)));
    }

    @Operation(summary = "테넌트 DB 생성 재시도", security = { @SecurityRequirement(name = "Authorization") },
            tags = { "SystemTenantDbApiController" })
    @PostMapping("/{tenantId}/retry")
    public ResultVO retry(@PathVariable Long tenantId, @RequestBody TenantCreateRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        require(user, MenuPermissionGuard.Action.CREATE);
        return item(tenantDbCreationService.retry(tenantId, request, actorId(user)));
    }

    @Operation(summary = "테넌트 DB 마이그레이션", security = { @SecurityRequirement(name = "Authorization") },
            tags = { "SystemTenantDbApiController" })
    @PostMapping("/{tenantId}/migrate")
    public ResultVO migrate(@PathVariable Long tenantId, @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user)
            throws Exception {
        require(user, MenuPermissionGuard.Action.UPDATE);
        return item(tenantMigrationService.migrate(tenantId));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ResultVO> handleInputError(IllegalArgumentException ex) {
        return error(HttpStatus.BAD_REQUEST, ResponseCode.INPUT_CHECK_ERROR, ex.getMessage());
    }

    /** 중복·설정 누락·대상 없음의 사유를 화면에 전달한다. 권한 오류는 공통 처리에 맡긴다. */
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ResultVO> handleStatus(ResponseStatusException ex) {
        if (ex.getStatus() == HttpStatus.UNAUTHORIZED || ex.getStatus() == HttpStatus.FORBIDDEN) {
            throw ex;
        }
        return error(ex.getStatus(), ResponseCode.INPUT_CHECK_ERROR, ex.getReason());
    }

    private void require(LoginVO user, MenuPermissionGuard.Action action) throws Exception {
        PlatformAdminGuard.requirePlatformAdmin(user);
        menus.require(user, MENU_PATH, action);
    }

    private static Long actorId(LoginVO user) {
        String uniqId = user.getUniqId();
        return uniqId != null && uniqId.matches("\\d{1,18}") ? Long.valueOf(uniqId) : null;
    }

    private ResultVO item(Object value) {
        Map<String, Object> resultMap = new HashMap<>();
        resultMap.put("item", value);
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    private ResponseEntity<ResultVO> error(HttpStatus status, ResponseCode code, String message) {
        Map<String, Object> resultMap = new HashMap<>();
        resultMap.put("message", message);
        return ResponseEntity.status(status).body(resultVoHelper.buildFromMap(resultMap, code, message));
    }
}
