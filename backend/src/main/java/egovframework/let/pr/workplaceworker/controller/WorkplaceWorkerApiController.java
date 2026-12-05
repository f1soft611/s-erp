package egovframework.let.pr.workplaceworker.controller;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceWorkerChangesVO;
import egovframework.let.pr.workplaceworker.service.WorkplaceWorkerService;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/pr/workplace-workers")
@Tag(name = "WorkplaceWorkerApiController", description = "작업장별 작업자등록")
public class WorkplaceWorkerApiController {
    private final WorkplaceWorkerService service;
    private final SystemMenuService menuService;
    private final ResultVoHelper results;

    @GetMapping("/workplaces")
    public ResultVO listWorkplaces(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        if (!requirePermissions(user).isRead()) throw forbidden();
        return result(service.listWorkplaces(user.getTenantId()));
    }

    @GetMapping("/{groupId}/workers")
    public ResultVO listWorkers(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user, @PathVariable Long groupId) throws Exception {
        if (!requirePermissions(user).isRead()) throw forbidden();
        return result(service.listWorkers(user.getTenantId(), groupId));
    }

    @PostMapping("/{groupId}/workers/save-batch")
    public ResultVO save(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user, @PathVariable Long groupId,
            @RequestBody WorkplaceWorkerChangesVO changes) throws Exception {
        MenuPermissionVO permissions = requirePermissions(user);
        if (changes == null || changes.getAdded() == null || changes.getUpdated() == null || changes.getDeletedMapIds() == null) {
            throw new IllegalArgumentException("변경 내용을 확인해 주세요.");
        }
        if ((!changes.getAdded().isEmpty() && !permissions.isCreate())
                || (!changes.getUpdated().isEmpty() && !permissions.isUpdate())
                || (!changes.getDeletedMapIds().isEmpty() && !permissions.isDelete())) {
            throw forbidden();
        }
        return result(service.saveWorkers(user.getTenantId(), groupId, resolveUserId(user), changes));
    }

    private MenuPermissionVO requirePermissions(LoginVO user) throws Exception {
        if (user == null || user.getTenantId() == null || user.getTenantId() <= 0) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 테넌트를 확인해 주세요.");
        }
        MyMenuResponseVO tree = menuService.getMyMenuTree(user.getTenantId(), user.getId(), user.getRoleId(), user.getRoleCode());
        MenuPermissionVO permission = tree == null ? null : find(tree.getMenus());
        if (permission == null) throw forbidden();
        return permission;
    }

    private MenuPermissionVO find(List<MenuTreeNodeVO> nodes) {
        if (nodes == null) return null;
        for (MenuTreeNodeVO node : nodes) {
            if ("/pr/master/workplace-worker".equals(node.getPath())) return node.getPermissions();
            MenuPermissionVO child = find(node.getChildren());
            if (child != null) return child;
        }
        return null;
    }

    private Long resolveUserId(LoginVO user) {
        if (user == null || !StringUtils.hasText(user.getUniqId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 사용자 정보를 확인할 수 없습니다.");
        }
        try {
            return Long.valueOf(user.getUniqId().trim());
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 사용자 정보를 확인할 수 없습니다.");
        }
    }

    private ResponseStatusException forbidden() {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, ResponseCode.AUTH_ERROR.getMessage());
    }

    private ResultVO result(Object value) {
        Map<String, Object> map = new HashMap<>();
        map.put("resultList", value);
        return results.buildFromMap(map, ResponseCode.SUCCESS);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ResultVO> invalid(IllegalArgumentException error) {
        Map<String, Object> map = new HashMap<>();
        map.put("message", error.getMessage());
        return ResponseEntity.badRequest().body(results.buildFromMap(map, ResponseCode.INPUT_CHECK_ERROR, error.getMessage()));
    }
}
