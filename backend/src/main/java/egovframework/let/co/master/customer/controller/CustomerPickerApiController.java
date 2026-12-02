package egovframework.let.co.master.customer.controller;

import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.co.master.customer.service.CustomerPickerService;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/**
 * 거래처 선택 도움창 조회. 구매자재·영업 등 거래처 관리 메뉴 권한이 없는 화면에서도 쓰므로 관리자 전용이 아니며,
 * 그 대신 선택에 필요한 항목만 내려준다.
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/co/master/customers/picker")
@Tag(name = "CustomerPickerApiController", description = "거래처 선택 도움창")
public class CustomerPickerApiController {

    private final ResultVoHelper resultVoHelper;
    private final CustomerPickerService customerPickerService;

    @GetMapping
    public ResultVO listPickerCustomers(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long businessKind1,
            @RequestParam(required = false) String businessKind1SystemCode,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        Map<String, Object> resultMap = new HashMap<>();
        resultMap.put("resultList", customerPickerService.listCustomers(
                user.getTenantId(), keyword, businessKind1, businessKind1SystemCode));
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    @GetMapping("/classifications")
    public ResultVO listPickerClassifications(
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        Map<String, Object> resultMap = new HashMap<>();
        resultMap.put("resultList", customerPickerService.listKind1Options(user.getTenantId()));
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ResultVO> handleInputError(IllegalArgumentException ex) {
        Map<String, Object> errorMap = new HashMap<>();
        errorMap.put("message", ex.getMessage());
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(resultVoHelper.buildFromMap(errorMap, ResponseCode.INPUT_CHECK_ERROR, ex.getMessage()));
    }
}
