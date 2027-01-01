package egovframework.let.groupware.community.workspace.controller;

import java.util.HashMap;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.community.workspace.service.WorkspaceUnreadService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1/groupware/workspace/unread")
@Tag(name = "WorkspaceUnreadApiController", description = "Works 안 읽은 글 표시 API")
public class WorkspaceUnreadApiController {

    private final ResultVoHelper resultVoHelper;
    private final WorkspaceUnreadService unreadService;

    public WorkspaceUnreadApiController(ResultVoHelper resultVoHelper, WorkspaceUnreadService unreadService) {
        this.resultVoHelper = resultVoHelper;
        this.unreadService = unreadService;
    }

    @Operation(summary = "방별 안 읽은 글 수", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping
    public ResultVO list(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        HashMap<String, Object> result = new HashMap<>();
        result.put("items", unreadService.list(user));
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "글 읽음 처리와 읽음 수", security = @SecurityRequirement(name = "Authorization"))
    @PutMapping("/posts/{postId}")
    public ResultVO markPostRead(@PathVariable Long postId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        HashMap<String, Object> result = new HashMap<>();
        result.put("readCount", unreadService.markPostRead(user, postId));
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "방 읽음 처리", security = @SecurityRequirement(name = "Authorization"))
    @PutMapping("/{roomId}")
    public ResultVO markRead(@PathVariable Long roomId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        unreadService.markRead(user, roomId);
        return resultVoHelper.buildFromMap(new HashMap<String, Object>(), ResponseCode.SUCCESS);
    }
}
