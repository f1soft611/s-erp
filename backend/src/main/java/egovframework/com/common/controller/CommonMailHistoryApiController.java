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
import egovframework.let.system.history.service.SystemHistoryAccessGuard;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "CommonMailHistoryApiController", description = "시스템 메일 발송 이력 API")
public class CommonMailHistoryApiController {

    private final ResultVoHelper resultVoHelper;
    private final SystemHistoryAccessGuard accessGuard;
    private final CommonMailHistoryService mailHistoryService;

    public CommonMailHistoryApiController(ResultVoHelper resultVoHelper, SystemHistoryAccessGuard accessGuard,
            CommonMailHistoryService mailHistoryService) {
        this.resultVoHelper = resultVoHelper;
        this.accessGuard = accessGuard;
        this.mailHistoryService = mailHistoryService;
    }

    @Operation(summary = "메일 발송 이력 조회(이력관리 READ 권한)", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/system/mail-history")
    public ResultVO list(@ModelAttribute CommonMailHistorySearchVO search, @AuthenticationPrincipal LoginVO user)
            throws Exception {
        accessGuard.requireRead(user);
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
}
