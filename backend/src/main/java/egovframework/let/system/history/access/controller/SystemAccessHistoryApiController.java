package egovframework.let.system.history.access.controller;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import javax.servlet.http.HttpServletRequest;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.system.history.access.domain.model.SystemAccessLogSearchVO;
import egovframework.let.system.history.access.domain.model.SystemAccessMenuOpenRequestVO;
import egovframework.let.system.history.access.service.SystemAccessLogService;
import egovframework.let.system.history.access.service.SystemAccessLogService.AccessLogPage;
import egovframework.let.system.history.service.SystemHistoryAccessGuard;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * 시스템 이력관리 - 접속 이력 API. 권한은 이력관리 메뉴 READ 만 확인한다.
 * @author S-ERP
 * @since 2026.11.30
 * @version 1.0
 */
@RestController
@RequestMapping("/api/v1/system/history/access")
@Tag(name = "SystemAccessHistoryApiController", description = "시스템 접속 이력 API")
public class SystemAccessHistoryApiController {

    private static final String PLATFORM_ADMIN = "PLATFORM_ADMIN";
    private static final List<String> EVENT_CODES = Arrays.asList("LOGIN_OK", "LOGIN_FAIL", "LOGOUT", "MENU_OPEN");
    private static final int MAX_RANGE_DAYS = 30; // 양끝 포함 최대 31일
    private static final int MAX_KEYWORD_LENGTH = 50;
    private static final int DEFAULT_SIZE = 20;
    private static final int MAX_SIZE = 100;
    private static final int MAX_PAGE = 100000;

    private final ResultVoHelper resultVoHelper;
    private final SystemHistoryAccessGuard accessGuard;
    private final SystemAccessLogService accessLogService;

    public SystemAccessHistoryApiController(ResultVoHelper resultVoHelper, SystemHistoryAccessGuard accessGuard,
            SystemAccessLogService accessLogService) {
        this.resultVoHelper = resultVoHelper;
        this.accessGuard = accessGuard;
        this.accessLogService = accessLogService;
    }

    @Operation(summary = "접속 이력 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping
    public ResultVO list(@RequestParam(required = false) String from,
            @RequestParam(required = false) String to,
            @RequestParam(required = false) String eventCd,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long tenantId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        accessGuard.requireRead(user);

        SystemAccessLogSearchVO search = new SystemAccessLogSearchVO();
        // 플랫폼 관리자만 테넌트를 고를 수 있고(미지정이면 전체), 그 외에는 요청 값을 무시하고 본인 테넌트로 고정한다.
        search.setTenantId(isPlatformAdmin(user) ? tenantId : user.getTenantId());
        LocalDate fromDate = parseDate(from, "시작일");
        LocalDate toDate = parseDate(to, "종료일");
        if (toDate.isBefore(fromDate)) {
            throw badRequest("종료일은 시작일보다 빠를 수 없습니다.");
        }
        if (ChronoUnit.DAYS.between(fromDate, toDate) > MAX_RANGE_DAYS) {
            throw badRequest("조회 기간은 최대 31일까지 가능합니다.");
        }
        search.setFrom(fromDate);
        search.setTo(toDate);

        if (StringUtils.hasText(eventCd)) {
            if (!EVENT_CODES.contains(eventCd.trim())) {
                throw badRequest("알 수 없는 이벤트 구분입니다.");
            }
            search.setEventCd(eventCd.trim());
        }
        String trimmedKeyword = keyword == null ? null : keyword.trim();
        if (trimmedKeyword != null && trimmedKeyword.length() > MAX_KEYWORD_LENGTH) {
            throw badRequest("검색어는 50자 이하로 입력해 주세요.");
        }
        search.setKeyword(trimmedKeyword == null || trimmedKeyword.isEmpty() ? null : trimmedKeyword);
        search.setPage(page == null || page < 1 ? 1 : Math.min(page, MAX_PAGE));
        search.setSize(size == null || size < 1 ? DEFAULT_SIZE : Math.min(size, MAX_SIZE));

        AccessLogPage result = accessLogService.search(search);
        Map<String, Object> body = new HashMap<String, Object>();
        body.put("resultList", result.getItems());
        body.put("resultCnt", result.getTotal());
        return resultVoHelper.buildFromMap(body, ResponseCode.SUCCESS);
    }

    @Operation(summary = "메뉴 진입 기록", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/menu-open")
    public ResultVO menuOpen(@RequestBody(required = false) SystemAccessMenuOpenRequestVO body,
            @AuthenticationPrincipal LoginVO user, HttpServletRequest request) {
        // 이력관리 읽기 권한은 요구하지 않고 로그인 여부만 확인한다.
        if (user == null || user.getTenantId() == null || user.getTenantId() < 1 || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
        String menuUrl = body == null ? null : body.getMenuUrl();
        boolean recorded = accessLogService.recordMenuOpen(user, menuUrl, clientIp(request),
                request.getHeader("User-Agent"));
        Map<String, Object> result = new HashMap<String, Object>();
        result.put("recorded", recorded);
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    private static String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (StringUtils.hasText(forwarded)) {
            String first = forwarded.split(",")[0].trim();
            if (!first.isEmpty()) {
                return first;
            }
        }
        return request.getRemoteAddr();
    }

    private static boolean isPlatformAdmin(LoginVO user) {
        return user.getRoleCode() != null && PLATFORM_ADMIN.equals(user.getRoleCode().trim());
    }

    private static LocalDate parseDate(String value, String label) {
        if (!StringUtils.hasText(value)) {
            throw badRequest(label + "을(를) 입력해 주세요.");
        }
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException e) {
            throw badRequest(label + " 형식은 yyyy-MM-dd 입니다.");
        }
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
