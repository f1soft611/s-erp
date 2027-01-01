package egovframework.let.groupware.community.workspace.controller;

import java.util.HashMap;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.community.workspace.service.WorkspaceFavoriteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1/groupware/workspace/favorites")
@Tag(name = "WorkspaceFavoriteApiController", description = "Works 관심 방·업무 표 API")
public class WorkspaceFavoriteApiController {

    private final ResultVoHelper resultVoHelper;
    private final WorkspaceFavoriteService favoriteService;

    public WorkspaceFavoriteApiController(ResultVoHelper resultVoHelper, WorkspaceFavoriteService favoriteService) {
        this.resultVoHelper = resultVoHelper;
        this.favoriteService = favoriteService;
    }

    @Operation(summary = "관심 목록 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping
    public ResultVO list(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        HashMap<String, Object> result = new HashMap<>();
        result.put("items", favoriteService.list(user));
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "관심 등록", security = @SecurityRequirement(name = "Authorization"))
    @PutMapping("/{type}/{targetId}")
    public ResultVO add(@PathVariable String type, @PathVariable Long targetId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        favoriteService.add(user, type, targetId);
        return resultVoHelper.buildFromMap(new HashMap<String, Object>(), ResponseCode.SUCCESS);
    }

    @Operation(summary = "관심 해제", security = @SecurityRequirement(name = "Authorization"))
    @DeleteMapping("/{type}/{targetId}")
    public ResultVO remove(@PathVariable String type, @PathVariable Long targetId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        favoriteService.remove(user, type, targetId);
        return resultVoHelper.buildFromMap(new HashMap<String, Object>(), ResponseCode.SUCCESS);
    }
}
