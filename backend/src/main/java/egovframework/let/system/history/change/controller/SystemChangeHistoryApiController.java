package egovframework.let.system.history.change.controller;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.community.workspace.service.WorkspacePostService;
import egovframework.let.system.history.change.domain.model.SystemChangeHistorySearchVO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.history.change.service.SystemChangeHistoryService.ChangeHistoryPage;
import egovframework.let.system.history.service.SystemHistoryAccessGuard;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * 시스템 이력관리 - 업무 변경 이력 조회 API.
 * 통합 조회는 이력관리 메뉴 READ, 문서별 조회는 해당 문서 메뉴(예: 수주현황) READ 를 확인한다.
 * 조회 범위는 항상 로그인 사용자의 테넌트다.
 * @author S-ERP
 * @since 2026.12.01
 * @version 1.0
 */
@RestController
@RequestMapping("/api/v1/system/history/change")
@Tag(name = "SystemChangeHistoryApiController", description = "업무 변경 이력 API")
public class SystemChangeHistoryApiController {

    private static final List<String> ACTION_CODES = Arrays.asList("CREATE", "UPDATE", "DELETE");
    private static final int MAX_RANGE_DAYS = 30; // 양끝 포함 최대 31일
    private static final int MAX_KEYWORD_LENGTH = 50;
    private static final int DEFAULT_SIZE = 20;
    private static final int MAX_SIZE = 50;
    private static final int MAX_PAGE = 100000;

    private final ResultVoHelper resultVoHelper;
    private final SystemHistoryAccessGuard accessGuard;
    private final SystemChangeHistoryService changeHistoryService;

    private final WorkspacePostService workspacePosts;

    public SystemChangeHistoryApiController(ResultVoHelper resultVoHelper, SystemHistoryAccessGuard accessGuard,
            SystemChangeHistoryService changeHistoryService, WorkspacePostService workspacePosts) {
        this.workspacePosts = workspacePosts;
        this.resultVoHelper = resultVoHelper;
        this.accessGuard = accessGuard;
        this.changeHistoryService = changeHistoryService;
    }

    @Operation(summary = "업무 변경 이력 통합 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping(params = "unpaged!=true")
    public ResultVO list(@RequestParam(required = false) String from,
            @RequestParam(required = false) String to,
            @RequestParam(required = false) String moduleCd,
            @RequestParam(required = false) String docType,
            @RequestParam(required = false) String actionCd,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        return listInternal(from, to, moduleCd, docType, actionCd, keyword, page, size, false, false, user);
    }

    @Operation(summary = "업무 변경 이력 비페이징 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping(params = "unpaged=true")
    public ResultVO listUnpaged(@RequestParam(required = false) String from,
            @RequestParam(required = false) String to,
            @RequestParam(required = false) String moduleCd,
            @RequestParam(required = false) String docType,
            @RequestParam(required = false) String actionCd,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "false") boolean recentOnly,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        return listInternal(from, to, moduleCd, docType, actionCd, keyword, null, null, true, recentOnly, user);
    }

    private ResultVO listInternal(String from, String to, String moduleCd, String docType, String actionCd,
            String keyword, Integer page, Integer size, boolean unpaged, boolean recentOnly, LoginVO user) throws Exception {
        accessGuard.requireRead(user);

        SystemChangeHistorySearchVO search = new SystemChangeHistorySearchVO();
        // 요청에 tenantId 가 와도 사용하지 않고 로그인 사용자의 테넌트로 고정한다.
        search.setTenantId(user.getTenantId());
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

        if (StringUtils.hasText(moduleCd)) {
            if (!knownModules().contains(moduleCd.trim())) {
                throw badRequest("알 수 없는 모듈입니다.");
            }
            search.setModuleCd(moduleCd.trim());
        }
        if (StringUtils.hasText(docType)) {
            if (ChangeDoc.fromName(docType.trim()) == null) {
                throw badRequest("알 수 없는 문서 종류입니다.");
            }
            search.setDocType(docType.trim());
        }
        if (StringUtils.hasText(actionCd)) {
            if (!ACTION_CODES.contains(actionCd.trim())) {
                throw badRequest("알 수 없는 액션 구분입니다.");
            }
            search.setActionCd(actionCd.trim());
        }
        String trimmedKeyword = keyword == null ? null : keyword.trim();
        if (trimmedKeyword != null && trimmedKeyword.length() > MAX_KEYWORD_LENGTH) {
            throw badRequest("검색어는 50자 이하로 입력해 주세요.");
        }
        search.setKeyword(trimmedKeyword == null || trimmedKeyword.isEmpty() ? null : trimmedKeyword);
        search.setUnpaged(unpaged);
        search.setRecentOnly(recentOnly);
        applyPaging(search, page, size);

        return toResult(changeHistoryService.search(search));
    }

    @Operation(summary = "문서별 업무 변경 이력 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/documents/{docType}/{docId}")
    public ResultVO documentHistory(@PathVariable String docType, @PathVariable Long docId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        ChangeDoc doc = ChangeDoc.fromName(docType);
        if (doc == null || doc == ChangeDoc.WORKS_ROW) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "알 수 없는 문서 종류입니다.");
        }
        if (docId == null || docId < 1L) {
            throw badRequest("문서 ID가 올바르지 않습니다.");
        }
        accessGuard.requireRead(user, doc.getReadMenuPath());
        // Works 글 이력에는 본문이 담기므로 글을 읽을 수 있는 방 구성원에게만 보인다(삭제한 방은 404).
        if (doc == ChangeDoc.WORKSPACE_POST) {
            workspacePosts.getPost(user, docId);
        }

        SystemChangeHistorySearchVO search = new SystemChangeHistorySearchVO();
        search.setTenantId(user.getTenantId());
        search.setDocType(doc.name());
        search.setDocId(docId);
        applyPaging(search, page, size);

        return toResult(changeHistoryService.searchByDocument(search));
    }

    private ResultVO toResult(ChangeHistoryPage result) throws Exception {
        Map<String, Object> body = new HashMap<String, Object>();
        body.put("resultList", result.getItems());
        body.put("resultCnt", result.getTotal());
        return resultVoHelper.buildFromMap(body, ResponseCode.SUCCESS);
    }

    private static void applyPaging(SystemChangeHistorySearchVO search, Integer page, Integer size) {
        search.setPage(page == null || page < 1 ? 1 : Math.min(page, MAX_PAGE));
        search.setSize(size == null || size < 1 ? DEFAULT_SIZE : Math.min(size, MAX_SIZE));
    }

    private static Set<String> knownModules() {
        Set<String> modules = new HashSet<String>();
        for (ChangeDoc doc : ChangeDoc.values()) {
            modules.add(doc.getModuleCd());
        }
        return modules;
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
