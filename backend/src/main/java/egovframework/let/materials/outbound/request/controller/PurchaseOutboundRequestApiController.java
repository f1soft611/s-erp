package egovframework.let.materials.outbound.request.controller;

import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestSaveRequestVO;
import egovframework.let.materials.outbound.request.service.PurchaseOutboundRequestService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/**
 * 자재출고의뢰 등록/조회/수정/삭제 API 요청을 처리하는 컨트롤러 클래스.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/materials/outbound-requests")
@Tag(name = "PurchaseOutboundRequestApiController", description = "자재출고의뢰 관리")
public class PurchaseOutboundRequestApiController {

    private final ResultVoHelper resultVoHelper;
    private final PurchaseOutboundRequestService purchaseOutboundRequestService;

    @Operation(summary = "자재출고의뢰 등록",
            description = "로그인 사용자를 요청자로 품목, 창고, 사용용도를 검증한 뒤 자재출고의뢰를 등록한다",
            security = { @SecurityRequirement(name = "Authorization") },
            tags = { "PurchaseOutboundRequestApiController" })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "201", description = "등록 성공"),
            @ApiResponse(responseCode = "400", description = "요청 값이 유효하지 않음"),
            @ApiResponse(responseCode = "401", description = "인증된 사용자가 아님"),
            @ApiResponse(responseCode = "404", description = "품목을 찾을 수 없음")
    })
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ResultVO createRequest(@RequestBody PurchaseOutboundRequestSaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", purchaseOutboundRequestService.createRequest(user.getTenantId(), user.getId(), payload));
        values.put("message", "자재출고의뢰가 등록되었습니다.");
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "자재출고의뢰 조회",
            description = "로그인 사용자의 테넌트 기준으로 자재출고의뢰 헤더와 상세(출고 합계 포함)를 조회한다",
            security = { @SecurityRequirement(name = "Authorization") },
            tags = { "PurchaseOutboundRequestApiController" })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "조회 성공"),
            @ApiResponse(responseCode = "401", description = "인증된 사용자가 아님"),
            @ApiResponse(responseCode = "404", description = "자재출고의뢰를 찾을 수 없음")
    })
    @GetMapping("/{purchaseOutboundRequestId}")
    public ResultVO getRequest(@PathVariable Long purchaseOutboundRequestId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", purchaseOutboundRequestService.getRequest(user.getTenantId(), purchaseOutboundRequestId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "자재출고의뢰 수정",
            description = "자재출고의뢰 헤더와 상세를 수정한다. 출고되었거나 마감된 행은 수정·삭제할 수 없다",
            security = { @SecurityRequirement(name = "Authorization") },
            tags = { "PurchaseOutboundRequestApiController" })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "수정 성공"),
            @ApiResponse(responseCode = "400", description = "요청 값이 유효하지 않음"),
            @ApiResponse(responseCode = "401", description = "인증된 사용자가 아님"),
            @ApiResponse(responseCode = "404", description = "자재출고의뢰 또는 품목을 찾을 수 없음"),
            @ApiResponse(responseCode = "409", description = "출고되었거나 동시에 변경됨")
    })
    @PutMapping("/{purchaseOutboundRequestId}")
    public ResultVO updateRequest(@PathVariable Long purchaseOutboundRequestId,
            @RequestBody PurchaseOutboundRequestSaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", purchaseOutboundRequestService.updateRequest(
                user.getTenantId(), user.getId(), purchaseOutboundRequestId, payload));
        values.put("message", "자재출고의뢰가 수정되었습니다.");
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "자재출고의뢰 삭제",
            description = "출고 이력이 없는 자재출고의뢰를 미사용(취소) 처리한다",
            security = { @SecurityRequirement(name = "Authorization") },
            tags = { "PurchaseOutboundRequestApiController" })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "삭제 성공"),
            @ApiResponse(responseCode = "401", description = "인증된 사용자가 아님"),
            @ApiResponse(responseCode = "404", description = "자재출고의뢰를 찾을 수 없음"),
            @ApiResponse(responseCode = "409", description = "출고되었거나 마감된 품목이 있음")
    })
    @DeleteMapping("/{purchaseOutboundRequestId}")
    public ResultVO deleteRequest(@PathVariable Long purchaseOutboundRequestId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        purchaseOutboundRequestService.deleteRequest(user.getTenantId(), user.getId(), purchaseOutboundRequestId);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("message", "자재출고의뢰가 삭제되었습니다.");
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }
}
