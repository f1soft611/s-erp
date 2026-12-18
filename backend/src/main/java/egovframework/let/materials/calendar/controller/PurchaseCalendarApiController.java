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
import io.swagger.v3.oas.annotations.Parameter;
import lombok.RequiredArgsConstructor;

/** 구매 종합캘린더(읽기 전용). 인증 방식은 기존 구매 조회 API(발주현황 등)와 같다. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/materials/calendar")
public class PurchaseCalendarApiController {
    private final ResultVoHelper resultVoHelper;
    private final PurchaseCalendarService purchaseCalendarService;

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

    @GetMapping("/order-lines/{purchaseOrderDetailId}")
    public ResultVO getOrderLine(@PathVariable Long purchaseOrderDetailId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", purchaseCalendarService.getOrderLineDetail(user.getTenantId(), purchaseOrderDetailId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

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
