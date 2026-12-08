package egovframework.let.materials.outbound.create.controller;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

import org.springframework.format.annotation.DateTimeFormat;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundSaveRequestVO;
import egovframework.let.materials.outbound.create.service.PurchaseOutboundService;
import egovframework.let.materials.outbound.create.service.PurchaseOutboundStockService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/**
 * 자재출고 대상 조회와 출고 등록/조회/수정/취소 API 요청을 처리하는 컨트롤러 클래스.
 *
 * @author S-ERP
 * @since 2026.11.25
 * @version 1.0
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/materials")
@Tag(name = "PurchaseOutboundApiController", description = "자재출고 관리")
public class PurchaseOutboundApiController {

    private static final String TAG = "PurchaseOutboundApiController";

    private final ResultVoHelper resultVoHelper;
    private final PurchaseOutboundService purchaseOutboundService;
    private final PurchaseOutboundStockService purchaseOutboundStockService;

    @Operation(summary = "출고 대상 의뢰 품목 목록",
            description = "의뢰가 정상이고 마감되지 않았으며 출고 잔량이 남은 의뢰 품목을 불출요청일 기간과 통합검색으로 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping("/outbound-candidates")
    public ResultVO listCandidates(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDt,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDt,
            @RequestParam(required = false) String keyword,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("resultList", purchaseOutboundService.listCandidates(user.getTenantId(), fromDt, toDt, keyword));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "출고 가능 재고 LOT 목록",
            description = "품목·창고(선택: Location)에서 재고 있는 LOT 행을 FEFO 순으로 조회한다. excludeOutboundId는 수정 중인 출고의 기존 수량을 현재고에 되돌려 계산한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "조회 성공"),
            @ApiResponse(responseCode = "400", description = "품목 또는 창고 누락")
    })
    @GetMapping("/outbound-stock-lots")
    public ResultVO listStockLots(@RequestParam Long materialId, @RequestParam Long warehouseId,
            @RequestParam(required = false) String locationCode,
            @RequestParam(required = false) Long excludeOutboundId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("resultList", purchaseOutboundStockService.listStockLots(
                user.getTenantId(), materialId, warehouseId, locationCode, excludeOutboundId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "출고 LOT FEFO 분할 제안",
            description = "의뢰 품목의 필요 수량(qty, 없으면 의뢰 잔량)을 FEFO로 채운 분할 제안을 조회한다. 재고가 모자라면 가능한 만큼만 채우고 shortageQty를 돌려준다. 조회 전용이며 저장 시 서버가 다시 검증한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "조회 성공"),
            @ApiResponse(responseCode = "400", description = "값 오류"),
            @ApiResponse(responseCode = "404", description = "의뢰 품목 또는 창고를 찾을 수 없음"),
            @ApiResponse(responseCode = "409", description = "마감된 의뢰 품목")
    })
    @GetMapping("/outbound-lot-suggestions")
    public ResultVO suggestLots(@RequestParam Long requestDetailId, @RequestParam Long warehouseId,
            @RequestParam(required = false) BigDecimal qty,
            @RequestParam(required = false) Long excludeOutboundId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", purchaseOutboundStockService.suggestLots(
                user.getTenantId(), requestDetailId, warehouseId, qty, excludeOutboundId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "자재출고 등록",
            description = "의뢰 품목을 묶어 자재출고를 등록한다. 잔량을 넘는 출고는 거부한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "201", description = "등록 성공"),
            @ApiResponse(responseCode = "400", description = "요청 값이 유효하지 않음"),
            @ApiResponse(responseCode = "404", description = "의뢰 품목을 찾을 수 없음"),
            @ApiResponse(responseCode = "409", description = "잔량 초과 또는 마감된 의뢰 품목")
    })
    @PostMapping("/outbounds")
    @ResponseStatus(HttpStatus.CREATED)
    public ResultVO createOutbound(@RequestBody PurchaseOutboundSaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", purchaseOutboundService.createOutbound(user.getTenantId(), user.getId(), payload));
        values.put("message", "자재출고가 등록되었습니다.");
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "자재출고 조회", description = "자재출고 헤더와 상세(의뢰 정보 포함)를 조회한다. 취소된 출고도 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "조회 성공"),
            @ApiResponse(responseCode = "404", description = "자재출고를 찾을 수 없음")
    })
    @GetMapping("/outbounds/{purchaseOutboundId}")
    public ResultVO getOutbound(@PathVariable Long purchaseOutboundId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", purchaseOutboundService.getOutbound(user.getTenantId(), purchaseOutboundId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "자재출고 수정", description = "마감 전 자재출고를 수정한다. 잔량 검증은 이 출고의 기존 수량을 제외하고 다시 한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "수정 성공"),
            @ApiResponse(responseCode = "400", description = "요청 값이 유효하지 않음"),
            @ApiResponse(responseCode = "404", description = "자재출고 또는 의뢰 품목을 찾을 수 없음"),
            @ApiResponse(responseCode = "409", description = "잔량 초과, 마감된 의뢰 품목 또는 동시 변경")
    })
    @PutMapping("/outbounds/{purchaseOutboundId}")
    public ResultVO updateOutbound(@PathVariable Long purchaseOutboundId,
            @RequestBody PurchaseOutboundSaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", purchaseOutboundService.updateOutbound(
                user.getTenantId(), user.getId(), purchaseOutboundId, payload));
        values.put("message", "자재출고가 수정되었습니다.");
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "자재출고 취소", description = "마감 전 자재출고를 취소한다. 취소하면 의뢰 잔량이 복원된다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "취소 성공"),
            @ApiResponse(responseCode = "404", description = "자재출고를 찾을 수 없거나 이미 취소됨"),
            @ApiResponse(responseCode = "409", description = "마감된 의뢰 품목이 있음")
    })
    @DeleteMapping("/outbounds/{purchaseOutboundId}")
    public ResultVO cancelOutbound(@PathVariable Long purchaseOutboundId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        purchaseOutboundService.cancelOutbound(user.getTenantId(), user.getId(), purchaseOutboundId);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("message", "자재출고가 취소되었습니다.");
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }
}
