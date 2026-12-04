package egovframework.let.co.master.customer.controller;

import java.util.HashMap;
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
import egovframework.com.cmm.util.EgovAccessControlHelper;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.co.master.customer.domain.model.CustomerContactBatchSaveRequestVO;
import egovframework.let.co.master.customer.domain.model.CustomerContactBatchSaveResultVO;
import egovframework.let.co.master.customer.service.CustomerContactBatchService;
import egovframework.let.co.master.customer.service.CustomerContactService;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/co/master/customers/{customerId}/contacts")
@Tag(name = "CustomerContactApiController", description = "거래처담당자 관리")
public class CustomerContactApiController {

    private final ResultVoHelper resultVoHelper;
    private final CustomerContactService customerContactService;
    private final CustomerContactBatchService customerContactBatchService;

    @GetMapping
    public ResultVO listContacts(
            @PathVariable Long customerId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return result("resultList", customerContactService.listContacts(user.getTenantId(), customerId));
    }

    @PostMapping("/save-batch")
    public ResponseEntity<ResultVO> saveBatch(
            @PathVariable Long customerId,
            @RequestBody CustomerContactBatchSaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAdmin(user);
        try {
            CustomerContactBatchSaveResultVO result = customerContactBatchService.saveBatch(
                    user.getTenantId(), resolveUserId(user), customerId, payload);
            return ResponseEntity.ok(result("item", result));
        } catch (IllegalArgumentException ex) {
            return badRequest(ex.getMessage());
        }
    }

    private ResultVO result(String key, Object value) {
        Map<String, Object> map = new HashMap<>();
        map.put(key, value);
        return resultVoHelper.buildFromMap(map, ResponseCode.SUCCESS);
    }

    private void requireAdmin(LoginVO user) {
        if (!EgovAccessControlHelper.isTenantAdmin(user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, ResponseCode.AUTH_ERROR.getMessage());
        }
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ResultVO> handleInputError(IllegalArgumentException ex) {
        return badRequest(ex.getMessage());
    }

    private ResponseEntity<ResultVO> badRequest(String message) {
        Map<String, Object> errorMap = new HashMap<>();
        errorMap.put("message", message);
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(resultVoHelper.buildFromMap(errorMap, ResponseCode.INPUT_CHECK_ERROR, message));
    }

    private Long resolveUserId(LoginVO user) {
        if (user == null || !StringUtils.hasText(user.getUniqId())) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "인증 사용자 정보를 확인할 수 없습니다.");
        }
        try {
            return Long.valueOf(user.getUniqId().trim());
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "인증 사용자 정보를 확인할 수 없습니다.");
        }
    }
}
