package egovframework.let.materials.outbound.status.controller;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.materials.outbound.status.domain.model.PurchaseOutboundHistoryVO;
import egovframework.let.materials.outbound.status.domain.model.PurchaseOutboundStatusSearchVO;
import egovframework.let.materials.outbound.status.domain.model.PurchaseOutboundStatusVO;
import egovframework.let.materials.outbound.status.service.PurchaseOutboundStatusService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/**
 * 출고의뢰별출고현황 조회 API 컨트롤러 클래스.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/materials/outbound-request-status")
@Tag(name = "PurchaseOutboundStatusApiController", description = "출고의뢰별출고현황")
public class PurchaseOutboundStatusApiController {

    private final ResultVoHelper resultVoHelper;
    private final PurchaseOutboundStatusService purchaseOutboundStatusService;

    @Operation(summary = "출고의뢰별출고현황 조회",
            description = "로그인 사용자의 테넌트 기준으로 출고의뢰 상세를 행 단위로 펼쳐 요청량·출고량·미출고량과 출고 진행을 조회한다",
            security = { @SecurityRequirement(name = "Authorization") },
            tags = { "PurchaseOutboundStatusApiController" })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "조회 성공"),
            @ApiResponse(responseCode = "400", description = "검색 조건이 유효하지 않음"),
            @ApiResponse(responseCode = "401", description = "인증된 사용자가 아님")
    })
    @GetMapping
    public ResultVO selectOutboundStatusList(@ModelAttribute PurchaseOutboundStatusSearchVO search,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
        List<PurchaseOutboundStatusVO> resultList =
                purchaseOutboundStatusService.selectOutboundStatusList(user.getTenantId(), search);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("resultList", resultList);
        values.put("resultCnt", resultList.size());
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "출고의뢰별 출고 이력 조회",
            description = "출고의뢰 한 건에 연결된 출고(정상·취소)를 품목 행 단위로 조회한다",
            security = { @SecurityRequirement(name = "Authorization") },
            tags = { "PurchaseOutboundStatusApiController" })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "조회 성공"),
            @ApiResponse(responseCode = "401", description = "인증된 사용자가 아님")
    })
    @GetMapping("/{purchaseOutboundRequestId}/history")
    public ResultVO selectOutboundHistory(@PathVariable Long purchaseOutboundRequestId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
        List<PurchaseOutboundHistoryVO> resultList =
                purchaseOutboundStatusService.selectOutboundHistory(user.getTenantId(), purchaseOutboundRequestId);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("resultList", resultList);
        values.put("resultCnt", resultList.size());
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }
}
