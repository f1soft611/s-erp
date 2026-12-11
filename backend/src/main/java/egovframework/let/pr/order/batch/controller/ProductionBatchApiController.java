package egovframework.let.pr.order.batch.controller;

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
import egovframework.let.pr.order.batch.domain.model.ProductionBatchGenerateRequestVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchPreviewRequestVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchUpdateRequestVO;
import egovframework.let.pr.order.batch.service.ProductionBatchService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/**
 * 생산지시 배치(공정계획) 생성·조회·수정·취소 API 요청을 처리하는 컨트롤러 클래스.
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/pr/production-batches")
@Tag(name = "ProductionBatchApiController", description = "생산지시 공정계획(배치)")
public class ProductionBatchApiController {

    private static final String TAG = "ProductionBatchApiController";

    private final ResultVoHelper resultVoHelper;
    private final ProductionBatchService batchService;

    @Operation(summary = "배치(공정계획) 목록", description = "생산일자 기준으로 배치를 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping
    public ResultVO listBatches(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate productionDt,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate productionDtFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate productionDtTo,
            @RequestParam(required = false) String keyword,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return result("resultList",
                batchService.listBatches(user.getTenantId(), productionDt, productionDtFrom, productionDtTo, keyword),
                null);
    }

    @Operation(summary = "소요량(BOM) 병합 조회", description = "생산일자 기준 원자재·포장재 소요량을 병합해 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping("/materials")
    public ResultVO listMaterialSummary(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate productionDt,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate productionDtFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate productionDtTo,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return result("resultList",
                batchService.listMaterialSummary(user.getTenantId(), productionDt, productionDtFrom, productionDtTo),
                null);
    }

    @Operation(summary = "배치 원자재 계획 조회", description = "특정 배치의 원자재 계량계획을 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping("/{productionBatchId}/materials")
    public ResultVO listBatchMaterials(@PathVariable Long productionBatchId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return result("resultList", batchService.listBatchMaterials(user.getTenantId(), productionBatchId), null);
    }

    @Operation(summary = "공정계획(배치) 생성", description = "품군별로 체크된 포장계획을 묶어 배치수만큼 배치를 생성한다. 이미 연결된 포장계획이 섞이면 재생성한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "201", description = "생성 성공"),
            @ApiResponse(responseCode = "400", description = "입력값이 유효하지 않음(판당수량·중량 미입력 등)"),
            @ApiResponse(responseCode = "409", description = "포장계획이 변경됨")
    })
    @PostMapping("/generate")
    @ResponseStatus(HttpStatus.CREATED)
    public ResultVO generateBatches(@RequestBody ProductionBatchGenerateRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return result("resultList", batchService.generateBatches(user.getTenantId(), user.getId(), payload),
                "공정계획이 생성되었습니다.");
    }

    @Operation(summary = "배합계획·계량계획 미리보기", description = "체크된 포장계획(저장 전 담긴 행 포함)만으로 계산만 하고 저장하지 않는다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @PostMapping("/preview")
    public ResultVO previewBatches(@RequestBody ProductionBatchPreviewRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return result("item", batchService.previewBatches(user.getTenantId(), payload), null);
    }

    @Operation(summary = "배치수량 수정", description = "배치의 수량(판/개수/중량)을 수정하고 그 배치의 원자재 계획만 다시 계산한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "수정 성공"),
            @ApiResponse(responseCode = "404", description = "배치를 찾을 수 없음"),
            @ApiResponse(responseCode = "409", description = "취소되었거나 동시에 변경됨")
    })
    @PutMapping("/{productionBatchId}")
    public ResultVO updateBatchQty(@PathVariable Long productionBatchId,
            @RequestBody ProductionBatchUpdateRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return result("item",
                batchService.updateBatchQty(user.getTenantId(), user.getId(), productionBatchId, payload),
                "배치수량이 수정되었습니다.");
    }

    @Operation(summary = "배치 취소", description = "배치를 취소한다(use_at=N). 연결된 링크·원자재 계획을 함께 제거한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "취소 성공"),
            @ApiResponse(responseCode = "404", description = "배치를 찾을 수 없음"),
            @ApiResponse(responseCode = "409", description = "이미 취소됨")
    })
    @DeleteMapping("/{productionBatchId}")
    public ResultVO cancelBatch(@PathVariable Long productionBatchId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        batchService.cancelBatch(user.getTenantId(), user.getId(), productionBatchId);
        return result("item", null, "배치가 취소되었습니다.");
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
