package egovframework.let.materials.calendar.controller;

import java.util.HashMap;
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
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarResultVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSearchVO;
import egovframework.let.materials.calendar.service.PurchaseCalendarService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/** 구매 종합캘린더(읽기 전용). 인증 방식은 기존 구매 조회 API(발주현황 등)와 같다. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/materials/calendar")
@Tag(name = "PurchaseCalendarApiController", description = "구매 종합캘린더")
public class PurchaseCalendarApiController {
    private final ResultVoHelper resultVoHelper;
    private final PurchaseCalendarService purchaseCalendarService;

    @Operation(summary = "구매 종합캘린더 일정 조회",
            description = "로그인 사용자의 테넌트 기준으로 조회 기간 내 발주상세를 일정(1행=발주상세 1건)으로 펼쳐 검색 조건에 맞게 조회하고, 상단 요약 카드 값을 함께 반환한다",
            security = { @SecurityRequirement(name = "Authorization") },
            tags = { "PurchaseCalendarApiController" })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "조회 성공"),
            @ApiResponse(responseCode = "400", description = "조회 기간이 유효하지 않음(시작/종료일 누락 또는 최대 조회 기간 초과)"),
            @ApiResponse(responseCode = "401", description = "인증된 사용자가 아님")
    })
    @GetMapping("/events")
    public ResultVO listEvents(@ModelAttribute PurchaseCalendarSearchVO search,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        PurchaseCalendarResultVO result = purchaseCalendarService.listEvents(user.getTenantId(), search);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("events", result.getEvents());
        values.put("summary", result.getSummary());
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "발주상세 1건 상세 조회",
            description = "일정(발주상세) 클릭 시 우측 상세 패널에 표시할 발주상세 1건의 상세 정보와 연결된 가입고/검사/입고 문서를 조회한다",
            security = { @SecurityRequirement(name = "Authorization") },
            tags = { "PurchaseCalendarApiController" })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "조회 성공"),
            @ApiResponse(responseCode = "401", description = "인증된 사용자가 아님"),
            @ApiResponse(responseCode = "404", description = "해당 발주상세를 찾을 수 없음")
    })
    @GetMapping("/order-lines/{purchaseOrderDetailId}")
    public ResultVO getOrderLine(@PathVariable Long purchaseOrderDetailId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", purchaseCalendarService.getOrderLineDetail(user.getTenantId(), purchaseOrderDetailId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "품목 재고 현황 조회",
            description = "품목별 타임라인에서 품목 칩 클릭 시 상세 재고 서브패널에 표시할 현재고·창고별 재고·최근 입출고·미입고 발주를 조회 시점 스냅샷으로 조회한다",
            security = { @SecurityRequirement(name = "Authorization") },
            tags = { "PurchaseCalendarApiController" })
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "조회 성공"),
            @ApiResponse(responseCode = "401", description = "인증된 사용자가 아님")
    })
    @GetMapping("/items/{materialId}/stock")
    public ResultVO getItemStock(@PathVariable Long materialId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", purchaseCalendarService.getItemStock(user.getTenantId(), materialId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null || user.getTenantId() < 1L
                || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }
}
