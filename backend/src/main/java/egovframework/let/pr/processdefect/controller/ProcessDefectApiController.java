package egovframework.let.pr.processdefect.controller;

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
import egovframework.let.pr.processdefect.domain.model.DefectItemChangesVO;
import egovframework.let.pr.processdefect.domain.model.ProcessDefectLinkChangesVO;
import egovframework.let.pr.processdefect.service.ProcessDefectService;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/pr/process-defects")
@Tag(name = "ProcessDefectApiController", description = "공정별 불량등록")
public class ProcessDefectApiController {
    private final ProcessDefectService service;
    private final SystemMenuService menuService;
    private final ResultVoHelper results;

    @GetMapping("/defect-items")
    public ResultVO listDefectItems(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        if (!requirePermissions(user).isRead()) throw forbidden();
        return result(service.listDefectItems(user.getTenantId()));
    }

    @PostMapping("/defect-items/save-batch")
    public ResultVO saveDefectItems(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user,
            @RequestBody DefectItemChangesVO changes) throws Exception {
        MenuPermissionVO permissions = requirePermissions(user);
        if (changes == null || changes.getInsertedRows() == null || changes.getUpdatedRows() == null || changes.getDeletedRows() == null) {
            throw new IllegalArgumentException("변경 행을 확인해 주세요.");
        }
        if ((!changes.getInsertedRows().isEmpty() && !permissions.isCreate())
                || (!changes.getUpdatedRows().isEmpty() && !permissions.isUpdate())
                || (!changes.getDeletedRows().isEmpty() && !permissions.isDelete())) {
            throw forbidden();
        }
        return result(service.saveDefectItems(user.getTenantId(), resolveUserId(user), changes));
    }

    @GetMapping("/units")
    public ResultVO listUnits(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        if (!requirePermissions(user).isRead()) throw forbidden();
        return result(service.listUnits(user.getTenantId()));
    }

    @GetMapping("/processes")
    public ResultVO listProcesses(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        if (!requirePermissions(user).isRead()) throw forbidden();
        return result(service.listProcesses(user.getTenantId()));
    }

    @GetMapping("/{processId}/defect-items")
    public ResultVO listProcessDefectItems(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user,
            @PathVariable Long processId) throws Exception {
        if (!requirePermissions(user).isRead()) throw forbidden();
        return result(service.listProcessDefectItems(user.getTenantId(), processId));
    }

    @PostMapping("/{processId}/defect-items/save-batch")
    public ResultVO saveProcessDefectItems(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user,
            @PathVariable Long processId, @RequestBody ProcessDefectLinkChangesVO changes) throws Exception {
        MenuPermissionVO permissions = requirePermissions(user);
        if (changes == null || changes.getAddedDefectItemIds() == null || changes.getDeletedMapIds() == null) {
            throw new IllegalArgumentException("변경 내용을 확인해 주세요.");
        }
        if ((!changes.getAddedDefectItemIds().isEmpty() && !permissions.isCreate())
                || (!changes.getDeletedMapIds().isEmpty() && !permissions.isDelete())) {
            throw forbidden();
        }
        return result(service.saveProcessDefectItems(user.getTenantId(), resolveUserId(user), processId, changes));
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
            if ("/pr/master/process-defect".equals(node.getPath())) return node.getPermissions();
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
