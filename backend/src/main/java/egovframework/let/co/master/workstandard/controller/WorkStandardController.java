package egovframework.let.co.master.workstandard.controller;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

import org.springframework.format.annotation.DateTimeFormat.ISO;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardAggregateVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardRequestVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSearchCondition;
import egovframework.let.co.master.workstandard.service.WorkStandardService;
import egovframework.let.system.protection.MenuPermissionGuard;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1/co/master/work-standard")
@Tag(name = "WorkStandardController", description = "작업표준서 관리")
public class WorkStandardController {
    private static final String MENU_PATH = "/co/work-standard/work-standard-recipe";

    private final ResultVoHelper resultVoHelper;
    private final WorkStandardService workStandardService;
    private final MenuPermissionGuard menuPermissionGuard;

    public WorkStandardController(
            ResultVoHelper resultVoHelper,
            WorkStandardService workStandardService,
            MenuPermissionGuard menuPermissionGuard) {
        this.resultVoHelper = resultVoHelper;
        this.workStandardService = workStandardService;
        this.menuPermissionGuard = menuPermissionGuard;
    }

    @GetMapping
    public ResultVO listWorkStandards(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String ingredientName,
            @RequestParam(required = false) String changeType,
            @RequestParam(required = false) String itemKind,
            @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate periodFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate periodTo,
            @RequestParam(required = false) Boolean latestOnly,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requirePermission(user, MenuPermissionGuard.Action.READ);
        WorkStandardSearchCondition condition = new WorkStandardSearchCondition();
        condition.setKeyword(keyword);
        condition.setIngredientName(ingredientName);
        condition.setChangeType(changeType);
        condition.setItemKind(itemKind);
        condition.setPeriodFrom(periodFrom);
        condition.setPeriodTo(periodTo);
        condition.setLatestOnly(latestOnly);
        return result("resultList", workStandardService.listWorkStandards(user.getTenantId(), condition));
    }

    @GetMapping("/process-options")
    public ResultVO listProcessOptions(
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requirePermission(user, MenuPermissionGuard.Action.READ);
        return result("resultList", workStandardService.listProcessOptions(user.getTenantId()));
    }

    @GetMapping("/semi-formula")
    public ResultVO getSemiFormula(
            @RequestParam Long materialId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requirePermission(user, MenuPermissionGuard.Action.READ);
        return result("resultList", workStandardService.getLatestFormula(user.getTenantId(), materialId));
    }

    @GetMapping("/{workStandardId}")
    public ResultVO getWorkStandard(
            @PathVariable Long workStandardId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requirePermission(user, MenuPermissionGuard.Action.READ);
        return result("item", workStandardService.getWorkStandard(user.getTenantId(), workStandardId));
    }

    @PostMapping
    public ResponseEntity<ResultVO> createWorkStandard(
            @RequestBody WorkStandardRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requirePermission(user, MenuPermissionGuard.Action.CREATE);
        WorkStandardAggregateVO created = workStandardService.createWorkStandard(
                user.getTenantId(), actor(user), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(result("item", created));
    }

    @PutMapping("/{workStandardId}")
    public ResultVO updateWorkStandard(
            @PathVariable Long workStandardId,
            @RequestBody WorkStandardRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requirePermission(user, MenuPermissionGuard.Action.UPDATE);
        return result("item", workStandardService.updateWorkStandard(
                user.getTenantId(), actor(user), workStandardId, request));
    }

    @PostMapping("/{workStandardId}/revisions")
    public ResponseEntity<ResultVO> reviseWorkStandard(
            @PathVariable Long workStandardId,
            @RequestBody WorkStandardRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requirePermission(user, MenuPermissionGuard.Action.UPDATE);
        WorkStandardAggregateVO revised = workStandardService.reviseWorkStandard(
                user.getTenantId(), actor(user), workStandardId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(result("item", revised));
    }

    @DeleteMapping("/{workStandardId}")
    public ResultVO deleteWorkStandard(
            @PathVariable Long workStandardId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requirePermission(user, MenuPermissionGuard.Action.DELETE);
        workStandardService.deleteWorkStandard(user.getTenantId(), actor(user), workStandardId);
        Map<String, Object> deleted = new HashMap<>();
        deleted.put("workStandardId", workStandardId);
        return result("item", deleted);
    }

    private void requirePermission(LoginVO user, MenuPermissionGuard.Action action) throws Exception {
        menuPermissionGuard.require(user, MENU_PATH, action);
    }

    private Long actor(LoginVO user) {
        if (user == null || user.getUniqId() == null || user.getUniqId().trim().isEmpty()) {
            throw unauthorizedActor();
        }
        try {
            Long actorId = Long.valueOf(user.getUniqId().trim());
            if (actorId <= 0) {
                throw unauthorizedActor();
            }
            return actorId;
        } catch (NumberFormatException ex) {
            throw unauthorizedActor();
        }
    }

    private ResponseStatusException unauthorizedActor() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 사용자 정보를 확인할 수 없습니다.");
    }

    private ResultVO result(String key, Object value) {
        Map<String, Object> values = new HashMap<>();
        values.put(key, value);
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ResultVO> handleInputError(IllegalArgumentException ex) {
        Map<String, Object> error = new HashMap<>();
        error.put("message", ex.getMessage());
        return ResponseEntity.badRequest().body(
                resultVoHelper.buildFromMap(error, ResponseCode.INPUT_CHECK_ERROR, ex.getMessage()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ResultVO> handleMalformedRequest(HttpMessageNotReadableException ex) {
        return handleInputError(new IllegalArgumentException("작업표준서 입력 형식과 날짜·수량 값을 확인해 주세요.", ex));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ResultVO> handleInvalidPathOrFilter(MethodArgumentTypeMismatchException ex) {
        return handleInputError(new IllegalArgumentException("작업표준서 ID 또는 검색 조건을 확인해 주세요.", ex));
    }
}
