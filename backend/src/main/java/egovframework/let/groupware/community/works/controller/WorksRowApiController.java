package egovframework.let.groupware.community.works.controller;

import java.util.HashMap;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.community.works.domain.model.WorksImportRequestVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowBatchRequestVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowPageVO;
import egovframework.let.groupware.community.works.service.WorksRowService;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1/groupware/works/apps/{appId}/rows")
@Tag(name = "WorksRowApiController", description = "Works 업무 표 행 API")
public class WorksRowApiController {

    private final ResultVoHelper resultVoHelper;
    private final WorksRowService rowService;

    public WorksRowApiController(ResultVoHelper resultVoHelper, WorksRowService rowService) {
        this.resultVoHelper = resultVoHelper;
        this.rowService = rowService;
    }

    @Operation(summary = "업무 표 행 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping
    public ResultVO listRows(@PathVariable Long appId,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String filters,
            @RequestParam(required = false) String createdFrom,
            @RequestParam(required = false) String createdTo,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        WorksRowPageVO rows = rowService.listRows(user, appId, page, size, keyword, filters,
                createdFrom, createdTo);
        HashMap<String, Object> result = new HashMap<>();
        result.put("items", rows.getItems());
        result.put("total", rows.getTotal());
        result.put("page", rows.getPage());
        result.put("size", rows.getSize());
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "업무 표 엑셀 행 등록", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/import")
    public ResultVO importRows(@PathVariable Long appId, @RequestBody WorksImportRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        HashMap<String, Object> result = new HashMap<>();
        result.put("count", rowService.importRows(user, appId, request.getRows()));
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "업무 표 행 변경 이력", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/{rowId}/history")
    public ResultVO rowHistory(@PathVariable Long appId, @PathVariable Long rowId,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        SystemChangeHistoryService.ChangeHistoryPage history = rowService.rowHistory(user, appId, rowId, page, size);
        HashMap<String, Object> result = new HashMap<>();
        result.put("resultList", history.getItems());
        result.put("resultCnt", history.getTotal());
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "업무 표 행 일괄 저장", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/batch")
    public ResultVO saveRows(@PathVariable Long appId, @RequestBody WorksRowBatchRequestVO batch,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        rowService.saveRows(user, appId, batch);
        return resultVoHelper.buildFromMap(new HashMap<String, Object>(), ResponseCode.SUCCESS);
    }
}
