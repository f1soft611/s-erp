package egovframework.let.groupware.community.workspace.controller;

import java.util.HashMap;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.community.works.domain.model.WorksChartResultVO;
import egovframework.let.groupware.community.works.domain.model.WorksChartSaveRequestVO;
import egovframework.let.groupware.community.workspace.service.WorkspaceChartService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1/groupware/workspace/rooms/{roomId}/charts")
@Tag(name = "WorkspaceChartApiController", description = "Works 방 차트 API")
public class WorkspaceChartApiController {

    private final ResultVoHelper resultVoHelper;
    private final WorkspaceChartService chartService;

    public WorkspaceChartApiController(ResultVoHelper resultVoHelper, WorkspaceChartService chartService) {
        this.resultVoHelper = resultVoHelper;
        this.chartService = chartService;
    }

    @Operation(summary = "내 차트 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping
    public ResultVO listCharts(@PathVariable Long roomId,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String filters,
            @RequestParam(required = false) String createdFrom,
            @RequestParam(required = false) String createdTo,
            @RequestParam(required = false) String statusIds,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        WorksChartResultVO charts = chartService.listCharts(user, roomId, keyword, createdFrom, createdTo, filters,
                statusIds);
        HashMap<String, Object> result = new HashMap<>();
        result.put("saved", charts.isSaved());
        result.put("items", charts.getItems());
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "내 차트 저장", security = @SecurityRequirement(name = "Authorization"))
    @PutMapping
    public ResultVO saveCharts(@PathVariable Long roomId, @RequestBody WorksChartSaveRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        chartService.saveCharts(user, roomId, request.getItems());
        return resultVoHelper.buildFromMap(new HashMap<String, Object>(), ResponseCode.SUCCESS);
    }

    @Operation(summary = "기본 차트로 되돌리기", security = @SecurityRequirement(name = "Authorization"))
    @DeleteMapping
    public ResultVO resetCharts(@PathVariable Long roomId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        chartService.resetCharts(user, roomId);
        return resultVoHelper.buildFromMap(new HashMap<String, Object>(), ResponseCode.SUCCESS);
    }
}
