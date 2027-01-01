package egovframework.let.groupware.community.workspace.controller;

import java.util.HashMap;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGanttVO;
import egovframework.let.groupware.community.workspace.service.WorkspaceGanttService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1/groupware/workspace")
@Tag(name = "WorkspaceGanttApiController", description = "협업공간 간트 API")
public class WorkspaceGanttApiController {

    private final ResultVoHelper resultVoHelper;
    private final WorkspaceGanttService ganttService;

    public WorkspaceGanttApiController(ResultVoHelper resultVoHelper, WorkspaceGanttService ganttService) {
        this.resultVoHelper = resultVoHelper;
        this.ganttService = ganttService;
    }

    @Operation(summary = "간트 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/rooms/{roomId}/gantt")
    public ResultVO gantt(@PathVariable Long roomId,
            @RequestParam String from,
            @RequestParam String to,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        WorkspaceGanttVO gantt = ganttService.gantt(user, roomId, from, to);
        HashMap<String, Object> result = new HashMap<>();
        result.put("items", gantt.getItems());
        result.put("undated", gantt.getUndated());
        result.put("truncated", gantt.isTruncated());
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }
}
