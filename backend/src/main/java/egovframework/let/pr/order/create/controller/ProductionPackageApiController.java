package egovframework.let.pr.order.create.controller;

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
import egovframework.let.pr.order.create.domain.model.ProductionPackageCreateRequestVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageUpdateRequestVO;
import egovframework.let.pr.order.create.service.ProductionPackageService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/**
 * 생산지시 포장계획 후보 조회와 등록 API 요청을 처리하는 컨트롤러 클래스.
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/pr/production-packages")
@Tag(name = "ProductionPackageApiController", description = "생산지시 포장계획")
public class ProductionPackageApiController {

    private static final String TAG = "ProductionPackageApiController";

    private final ResultVoHelper resultVoHelper;
    private final ProductionPackageService packageService;

    @Operation(summary = "포장계획 목록", description = "생산일자·품목통합검색 기준으로 포장계획을 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping
    public ResultVO listPackages(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate productionDt,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate productionDtFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate productionDtTo,
            @RequestParam(required = false) String keyword,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return result("resultList",
                packageService.listPackages(user.getTenantId(), productionDt, productionDtFrom, productionDtTo, keyword),
                null);
    }

    @Operation(summary = "수주 참조 후보", description = "생산지시 잔량이 남은 수주 상세(라인)를 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping("/sales-order-candidates")
    public ResultVO listSalesOrderCandidates(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate orderDtFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate orderDtTo,
            @RequestParam(required = false) String keyword,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return result("resultList",
                packageService.listSalesOrderCandidates(user.getTenantId(), orderDtFrom, orderDtTo, keyword), null);
    }

    @Operation(summary = "직접 선택 후보", description = "최신 리비전 작업표준서가 있는 완제품/품규 목록을 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping("/work-standard-candidates")
    public ResultVO listWorkStandardCandidates(
            @RequestParam(required = false) String keyword,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return result("resultList", packageService.listWorkStandardCandidates(user.getTenantId(), keyword), null);
    }

    @Operation(summary = "포장계획 포장재 소요량 조회", description = "공정계획 생성 후 계산된 포장재 소요량을 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping("/{productionPackageId}/materials")
    public ResultVO listPackageMaterials(@PathVariable Long productionPackageId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return result("resultList", packageService.listPackageMaterials(user.getTenantId(), productionPackageId),
                null);
    }

    @Operation(summary = "포장계획 등록", description = "수주 참조 또는 직접 선택한 행을 한 번에 등록한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "201", description = "등록 성공"),
            @ApiResponse(responseCode = "400", description = "입력값이 유효하지 않음")
    })
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ResultVO createPackages(@RequestBody ProductionPackageCreateRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return result("item", packageService.createPackages(user.getTenantId(), user.getId(), payload),
                "포장계획이 등록되었습니다.");
    }

    @Operation(summary = "포장계획 수정", description = "수량·납기일·비고를 수정한다. 배치에 연결된 행은 수량을 바꿀 수 없다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "수정 성공"),
            @ApiResponse(responseCode = "404", description = "포장계획을 찾을 수 없음"),
            @ApiResponse(responseCode = "409", description = "취소되었거나 배치에 연결됨")
    })
    @PutMapping("/{productionPackageId}")
    public ResultVO updatePackage(@PathVariable Long productionPackageId,
            @RequestBody ProductionPackageUpdateRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return result("item",
                packageService.updatePackage(user.getTenantId(), user.getId(), productionPackageId, payload),
                "포장계획이 수정되었습니다.");
    }

    @Operation(summary = "포장계획 취소", description = "포장계획을 취소한다(use_at=N). 배치에 연결된 행은 취소할 수 없다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "취소 성공"),
            @ApiResponse(responseCode = "404", description = "포장계획을 찾을 수 없음"),
            @ApiResponse(responseCode = "409", description = "이미 취소되었거나 배치에 연결됨")
    })
    @DeleteMapping("/{productionPackageId}")
    public ResultVO cancelPackage(@PathVariable Long productionPackageId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        packageService.cancelPackage(user.getTenantId(), user.getId(), productionPackageId);
        return result("item", null, "포장계획이 취소되었습니다.");
    }

    private ResultVO result(String key, Object value, String message) {
        Map<String, Object> values = new HashMap<String, Object>();
        values.put(key, value);
        if (message != null) {
            values.put("message", message);
        }
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }
}
