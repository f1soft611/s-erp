package egovframework.com.common.controller;

import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.domain.model.CommonMailHistorySearchVO;
import egovframework.com.common.service.CommonMailHistoryService;
import egovframework.com.common.service.CommonMailHistoryService.HistoryPage;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "CommonMailHistoryApiController", description = "시스템 메일 발송 이력 API")
public class CommonMailHistoryApiController {

    private final ResultVoHelper resultVoHelper;
    private final CommonMailHistoryService mailHistoryService;

    public CommonMailHistoryApiController(ResultVoHelper resultVoHelper, CommonMailHistoryService mailHistoryService) {
        this.resultVoHelper = resultVoHelper;
        this.mailHistoryService = mailHistoryService;
    }

    @Operation(summary = "메일 발송 이력 조회(관리자)", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/system/mail-history")
    public ResultVO list(@ModelAttribute CommonMailHistorySearchVO search, @AuthenticationPrincipal LoginVO user)
            throws Exception {
        if (user == null || user.getTenantId() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증이 필요합니다.");
        }
        if (!isAdmin(user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "메일 발송 이력은 관리자만 조회할 수 있습니다.");
        }
        search.setTenantId(user.getTenantId());
        HistoryPage page;
        try {
            page = mailHistoryService.list(search);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }
        Map<String, Object> result = new HashMap<String, Object>();
        result.put("resultList", page.getItems());
        result.put("resultCnt", page.getTotal());
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    private boolean isAdmin(LoginVO user) {
        String role = user.getRoleCode() == null ? "" : user.getRoleCode().trim();
        return "PLATFORM_ADMIN".equals(role) || "ADMIN".equals(role) || "TENANT_ADMIN".equals(role);
    }
}
