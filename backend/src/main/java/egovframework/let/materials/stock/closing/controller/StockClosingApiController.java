package egovframework.let.materials.stock.closing.controller;

import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.materials.stock.closing.domain.model.StockClosingSaveRequestVO;
import egovframework.let.materials.stock.closing.service.StockClosingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/**
 * 재고입출마감 조회·지정·해제 API 요청을 처리하는 컨트롤러 클래스.
 *
 * @author S-ERP
 * @since 2026.12.07
 * @version 1.0
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/materials/stock-closings")
@Tag(name = "StockClosingApiController", description = "재고입출마감 관리")
public class StockClosingApiController {

    private static final String TAG = "StockClosingApiController";

    private final ResultVoHelper resultVoHelper;
    private final StockClosingService stockClosingService;

    @Operation(summary = "재고입출마감 조회",
            description = "마감 기준(정책), 현재 마감, 마감 이력(최신순)을 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping
    public ResultVO getClosing(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("closingType", stockClosingService.getClosingType(user.getTenantId()));
        values.put("current", stockClosingService.getCurrent(user.getTenantId()));
        values.put("resultList", stockClosingService.listHistory(user.getTenantId()));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "재고입출마감 지정",
            description = "정책 기준(일·월·년)에 맞는 값으로 마감을 지정한다. 마감일(포함) 이전의 입출고가 제한된다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "201", description = "지정 성공"),
            @ApiResponse(responseCode = "400", description = "입력 형식이 마감 기준과 맞지 않음")
    })
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ResultVO close(@RequestBody StockClosingSaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", stockClosingService.close(user.getTenantId(), user.getId(), payload));
        values.put("message", "재고마감이 지정되었습니다.");
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "재고입출마감 해제", description = "현재 마감을 해제한다. 이력은 남는다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "해제 성공"),
            @ApiResponse(responseCode = "409", description = "해제할 마감이 없음")
    })
    @DeleteMapping
    public ResultVO release(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", stockClosingService.release(user.getTenantId(), user.getId()));
        values.put("message", "재고마감이 해제되었습니다.");
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }
}
