package egovframework.let.sales.calendar.controller;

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
import egovframework.let.sales.calendar.domain.model.SalesCalendarResultVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarSearchVO;
import egovframework.let.sales.calendar.service.SalesCalendarService;
import io.swagger.v3.oas.annotations.Parameter;
import lombok.RequiredArgsConstructor;

/** 영업 종합캘린더(읽기 전용). 인증 방식은 기존 영업 조회 API(출하계획현황 등)와 같다. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/sales/calendar")
public class SalesCalendarApiController {
    private final ResultVoHelper resultVoHelper;
    private final SalesCalendarService salesCalendarService;

    @GetMapping("/events")
    public ResultVO listEvents(@ModelAttribute SalesCalendarSearchVO search,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        SalesCalendarResultVO result = salesCalendarService.listEvents(user.getTenantId(), user.getId(), search);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("events", result.getEvents());
        values.put("summary", result.getSummary());
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @GetMapping("/plans/{planDetailId}")
    public ResultVO getPlan(@PathVariable Long planDetailId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", salesCalendarService.getPlanDetail(user.getTenantId(), user.getId(), planDetailId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @GetMapping("/order-lines/{orderDetailId}")
    public ResultVO getOrderLine(@PathVariable Long orderDetailId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", salesCalendarService.getOrderLineDetail(user.getTenantId(), user.getId(), orderDetailId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @GetMapping("/items/{materialId}/stock")
    public ResultVO getItemStock(@PathVariable Long materialId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", salesCalendarService.getItemStock(user.getTenantId(), user.getId(), materialId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null || user.getTenantId() < 1L
                || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }
}
