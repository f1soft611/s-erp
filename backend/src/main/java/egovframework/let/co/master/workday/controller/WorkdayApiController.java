package egovframework.let.co.master.workday.controller;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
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
import egovframework.let.co.master.workday.domain.model.WorkdayGenerateRequestVO;
import egovframework.let.co.master.workday.domain.model.WorkdayHolidayRefreshRequestVO;
import egovframework.let.co.master.workday.domain.model.WorkdaySaveRequestVO;
import egovframework.let.co.master.workday.service.WorkdayService;
import egovframework.let.co.master.workday.service.impl.HolidayApiException;
import egovframework.let.co.master.workday.service.impl.PublicHolidayClient;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/co/master/workday")
@Tag(name = "WorkdayApiController", description = "업무일 관리")
public class WorkdayApiController {

    private final ResultVoHelper resultVoHelper;
    private final WorkdayService workdayService;
    private final PublicHolidayClient publicHolidayClient;
    private final SystemMenuService systemMenuService;

    @GetMapping
    public ResultVO listWorkdays(@RequestParam int year, @AuthenticationPrincipal LoginVO user)
            throws Exception {
        requirePermission(user, Operation.READ);
        return result("items", workdayService.listWorkdays(user.getTenantId(), year));
    }

    @GetMapping("/weeks")
    public ResultVO listWeeks(@RequestParam String from, @RequestParam String to,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requirePermission(user, Operation.READ);
        return result("items", workdayService.listWeeks(user.getTenantId(), from, to));
    }

    /** 담당업무 달력용. 메뉴 권한 없이 로그인 사용자 누구나 자기 회사의 휴무·특근을 본다. */
    @GetMapping("/calendar")
    public ResultVO listCalendarDays(@RequestParam String from, @RequestParam String to,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireTenant(user);
        return result("items", workdayService.listCalendarDays(user.getTenantId(), from, to));
    }

    @PutMapping("/batch")
    public ResultVO saveWorkdays(@RequestBody WorkdaySaveRequestVO payload,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requirePermission(user, Operation.UPDATE);
        workdayService.saveWorkdays(user.getTenantId(), userId(user), payload);
        return result("message", "저장되었습니다.");
    }

    @PostMapping("/generate")
    public ResultVO generateWorkdays(@RequestBody WorkdayGenerateRequestVO payload,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requirePermission(user, Operation.CREATE);
        workdayService.checkGeneratable(user.getTenantId(), payload);
        // 외부 API 는 DB 트랜잭션 밖에서 부른다.
        Map<LocalDate, String> holidays = payload.isIncludePublicHolidays()
                ? publicHolidayClient.fetchHolidays(payload.getYear())
                : Collections.<LocalDate, String>emptyMap();
        workdayService.generateWorkdays(user.getTenantId(), userId(user), payload, holidays);
        return result("message", "생성되었습니다.");
    }

    @PostMapping("/refresh-holidays")
    public ResultVO refreshHolidays(@RequestBody WorkdayHolidayRefreshRequestVO payload,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requirePermission(user, Operation.CREATE);
        Integer year = payload.getYear();
        if (year == null || !workdayService.hasWorkdays(user.getTenantId(), year)) {
            throw new IllegalArgumentException("업무일을 먼저 생성해 주세요.");
        }
        Map<LocalDate, String> holidays = publicHolidayClient.fetchHolidays(year);
        return result("updatedCount",
                workdayService.refreshHolidays(user.getTenantId(), userId(user), year, holidays));
    }

    @ExceptionHandler({ IllegalArgumentException.class, HolidayApiException.class })
    public ResponseEntity<ResultVO> handleInputError(RuntimeException ex) {
        Map<String, Object> error = new HashMap<>();
        error.put("message", ex.getMessage());
        return ResponseEntity.badRequest().body(
                resultVoHelper.buildFromMap(error, ResponseCode.INPUT_CHECK_ERROR, ex.getMessage()));
    }

    private void requirePermission(LoginVO user, Operation operation) throws Exception {
        requireTenant(user);
        MyMenuResponseVO tree = systemMenuService.getMyMenuTree(
                user.getTenantId(), user.getId(), user.getRoleId(), user.getRoleCode());
        if (tree != null && tree.getMenus() != null) {
            for (MenuTreeNodeVO module : tree.getMenus()) {
                List<String> segments = pathSegments(module.getPath());
                if (!segments.isEmpty() && "co".equals(segments.get(0))
                        && hasPermission(module.getChildren(), operation)) {
                    return;
                }
            }
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, ResponseCode.AUTH_ERROR.getMessage());
    }

    private static void requireTenant(LoginVO user) {
        if (user == null || user.getTenantId() == null || user.getTenantId() <= 0) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 테넌트 정보를 확인할 수 없습니다.");
        }
    }

    private boolean hasPermission(List<MenuTreeNodeVO> nodes, Operation operation) {
        if (nodes == null) {
            return false;
        }
        for (MenuTreeNodeVO node : nodes) {
            List<String> segments = pathSegments(node.getPath());
            MenuPermissionVO permissions = node.getPermissions();
            if (!segments.isEmpty() && "workday".equals(segments.get(segments.size() - 1))
                    && permissions != null && permits(permissions, operation)) {
                return true;
            }
            if (hasPermission(node.getChildren(), operation)) {
                return true;
            }
        }
        return false;
    }

    private static boolean permits(MenuPermissionVO permissions, Operation operation) {
        switch (operation) {
            case CREATE:
                return permissions.isCreate();
            case UPDATE:
                return permissions.isUpdate();
            default:
                return permissions.isRead() || permissions.isCreate() || permissions.isUpdate();
        }
    }

    private static List<String> pathSegments(String path) {
        if (path == null) {
            return Collections.emptyList();
        }
        String trimmed = path.replaceAll("^/+", "");
        return trimmed.isEmpty() ? Collections.<String>emptyList() : Arrays.asList(trimmed.split("/+"));
    }

    private static Long userId(LoginVO user) {
        try {
            return Long.valueOf(user.getUniqId().trim());
        } catch (NumberFormatException | NullPointerException ex) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 사용자 정보를 확인할 수 없습니다.");
        }
    }

    private ResultVO result(String key, Object value) {
        Map<String, Object> values = new HashMap<>();
        values.put(key, value);
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    private enum Operation {
        READ, CREATE, UPDATE
    }
}
