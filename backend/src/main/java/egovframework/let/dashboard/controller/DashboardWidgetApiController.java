package egovframework.let.dashboard.controller;

import java.util.Collections;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.dashboard.domain.model.DashboardWidgetListVO;
import egovframework.let.dashboard.service.DashboardWidgetService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/dashboard/widgets")
@Tag(name = "Dashboard", description = "권한별 종합현황 조회")
public class DashboardWidgetApiController {
    private final DashboardWidgetService dashboardWidgetService;
    private final ResultVoHelper resultVoHelper;

    @GetMapping
    @Operation(summary = "내 위젯 설정 조회", security = @SecurityRequirement(name = "Authorization"))
    public ResultVO list(@AuthenticationPrincipal LoginVO user) throws Exception {
        return response(dashboardWidgetService.list(user));
    }

    @PutMapping
    @Operation(summary = "내 위젯 설정 저장", security = @SecurityRequirement(name = "Authorization"))
    public ResultVO save(@AuthenticationPrincipal LoginVO user,
            @RequestBody DashboardWidgetListVO request) throws Exception {
        return response(dashboardWidgetService.save(user, request));
    }

    private ResultVO response(DashboardWidgetListVO result) {
        return resultVoHelper.buildFromMap(Collections.singletonMap("item", result), ResponseCode.SUCCESS);
    }
}
