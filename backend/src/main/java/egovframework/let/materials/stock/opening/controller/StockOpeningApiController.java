package egovframework.let.materials.stock.opening.controller;

import java.util.HashMap;
import java.util.List;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningImportRowVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningSaveRequestVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningStatusSearchVO;
import egovframework.let.materials.stock.opening.service.StockOpeningService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/**
 * 기초재고 등록/조회/수정/취소, 현황 조회, 엑셀 행 검증 API 요청을 처리하는 컨트롤러 클래스.
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/materials/stock-openings")
@Tag(name = "StockOpeningApiController", description = "기초재고 관리")
public class StockOpeningApiController {

    private static final String TAG = "StockOpeningApiController";

    private final ResultVoHelper resultVoHelper;
    private final StockOpeningService stockOpeningService;

    @Operation(summary = "기초재고현황 목록",
            description = "기준일 기간·통합검색·상태(ACTIVE/CANCELED/ALL)로 상세 행 단위 목록을 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping
    public ResultVO listStatus(
            @RequestParam(required = false) String openingDtFrom,
            @RequestParam(required = false) String openingDtTo,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        StockOpeningStatusSearchVO search = new StockOpeningStatusSearchVO();
        search.setOpeningDtFrom(openingDtFrom);
        search.setOpeningDtTo(openingDtTo);
        search.setKeyword(keyword);
        search.setStatus(status);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("resultList", stockOpeningService.listStatus(user.getTenantId(), search));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "기초재고 조회", description = "기초재고 헤더와 상세를 조회한다. 취소된 문서도 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "조회 성공"),
            @ApiResponse(responseCode = "404", description = "기초재고를 찾을 수 없음")
    })
    @GetMapping("/{stockOpeningId}")
    public ResultVO getOpening(@PathVariable Long stockOpeningId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", stockOpeningService.getOpening(user.getTenantId(), stockOpeningId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "기초재고 등록", description = "기초재고를 등록하고 행마다 LOT를 발급해 재고에 반영한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "201", description = "등록 성공"),
            @ApiResponse(responseCode = "400", description = "요청 값이 유효하지 않음"),
            @ApiResponse(responseCode = "409", description = "LOT 약어 미등록 등 재고 반영 불가")
    })
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ResultVO createOpening(@RequestBody StockOpeningSaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", stockOpeningService.createOpening(user.getTenantId(), user.getId(), payload));
        values.put("message", "기초재고가 등록되었습니다.");
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "기초재고 수정", description = "기초재고를 수정한다. 품목·제조일은 바꿀 수 없다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "수정 성공"),
            @ApiResponse(responseCode = "400", description = "요청 값이 유효하지 않음"),
            @ApiResponse(responseCode = "404", description = "기초재고를 찾을 수 없거나 취소됨"),
            @ApiResponse(responseCode = "409", description = "재고 부족 또는 동시 변경")
    })
    @PutMapping("/{stockOpeningId}")
    public ResultVO updateOpening(@PathVariable Long stockOpeningId, @RequestBody StockOpeningSaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item",
                stockOpeningService.updateOpening(user.getTenantId(), user.getId(), stockOpeningId, payload));
        values.put("message", "기초재고가 수정되었습니다.");
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "기초재고 취소", description = "기초재고를 취소하고 재고를 반대분개로 되돌린다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "취소 성공"),
            @ApiResponse(responseCode = "404", description = "기초재고를 찾을 수 없거나 이미 취소됨"),
            @ApiResponse(responseCode = "409", description = "재고 부족(이미 출고됨)")
    })
    @DeleteMapping("/{stockOpeningId}")
    public ResultVO cancelOpening(@PathVariable Long stockOpeningId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        stockOpeningService.cancelOpening(user.getTenantId(), user.getId(), stockOpeningId);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("message", "기초재고가 취소되었습니다.");
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "기초재고 엑셀 행 검증", description = "엑셀에서 읽은 행을 서버 규칙으로 검증한다. 저장하지 않는다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @PostMapping("/validate-import")
    public ResultVO validateImport(@RequestBody List<StockOpeningImportRowVO> rows,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("resultList", stockOpeningService.validateImport(user.getTenantId(), rows));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }
}
