package egovframework.let.groupware.community.works.controller;

import java.util.HashMap;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.community.works.domain.model.WorksAppSaveRequestVO;
import egovframework.let.groupware.community.works.service.WorksAppService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1/groupware/works")
@Tag(name = "WorksAppApiController", description = "Works 업무 표 API")
public class WorksAppApiController {

    private final ResultVoHelper resultVoHelper;
    private final WorksAppService appService;

    public WorksAppApiController(ResultVoHelper resultVoHelper, WorksAppService appService) {
        this.resultVoHelper = resultVoHelper;
        this.appService = appService;
    }

    @Operation(summary = "업무 표 목록 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/apps")
    public ResultVO listApps(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        HashMap<String, Object> result = new HashMap<>();
        result.put("items", appService.listApps(user));
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "업무 표 설정 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/apps/{appId}")
    public ResultVO getApp(@PathVariable Long appId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return item(appService.getApp(user, appId));
    }

    @Operation(summary = "업무 표 생성", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/apps")
    public ResponseEntity<ResultVO> createApp(@RequestBody WorksAppSaveRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return ResponseEntity.status(HttpStatus.CREATED).body(item(appService.createApp(user, request)));
    }

    @Operation(summary = "업무 표 설정 저장", security = @SecurityRequirement(name = "Authorization"))
    @PutMapping("/apps/{appId}")
    public ResultVO updateApp(@PathVariable Long appId, @RequestBody WorksAppSaveRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return item(appService.updateApp(user, appId, request));
    }

    @Operation(summary = "업무 표 삭제", security = @SecurityRequirement(name = "Authorization"))
    @DeleteMapping("/apps/{appId}")
    public ResultVO deleteApp(@PathVariable Long appId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        appService.deleteApp(user, appId);
        return resultVoHelper.buildFromMap(new HashMap<String, Object>(), ResponseCode.SUCCESS);
    }

    private ResultVO item(Object value) {
        HashMap<String, Object> result = new HashMap<>();
        result.put("item", value);
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }
}
