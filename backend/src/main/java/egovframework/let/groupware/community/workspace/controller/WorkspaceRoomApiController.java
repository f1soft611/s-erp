package egovframework.let.groupware.community.workspace.controller;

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
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomSaveRequestVO;
import egovframework.let.groupware.community.workspace.service.WorkspaceRoomService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1/groupware/workspace")
@Tag(name = "WorkspaceRoomApiController", description = "협업공간 방 API")
public class WorkspaceRoomApiController {

    private final ResultVoHelper resultVoHelper;
    private final WorkspaceRoomService roomService;

    public WorkspaceRoomApiController(ResultVoHelper resultVoHelper, WorkspaceRoomService roomService) {
        this.resultVoHelper = resultVoHelper;
        this.roomService = roomService;
    }

    @Operation(summary = "협업방 목록 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/rooms")
    public ResultVO listRooms(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        HashMap<String, Object> result = new HashMap<>();
        result.put("items", roomService.listRooms(user));
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "협업방 생성", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/rooms")
    public ResponseEntity<ResultVO> createRoom(
            @RequestBody WorkspaceRoomSaveRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        HashMap<String, Object> result = new HashMap<>();
        result.put("item", roomService.createRoom(user, request));
        return ResponseEntity.status(HttpStatus.CREATED).body(resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS));
    }

    @Operation(summary = "협업방 설정 저장", security = @SecurityRequirement(name = "Authorization"))
    @PutMapping("/rooms/{roomId}")
    public ResultVO updateRoom(
            @PathVariable Long roomId,
            @RequestBody WorkspaceRoomSaveRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        HashMap<String, Object> result = new HashMap<>();
        result.put("item", roomService.updateRoom(user, roomId, request));
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "협업방 삭제(숨김)", security = @SecurityRequirement(name = "Authorization"))
    @DeleteMapping("/rooms/{roomId}")
    public ResultVO deleteRoom(
            @PathVariable Long roomId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        roomService.deleteRoom(user, roomId);
        return resultVoHelper.buildFromMap(new HashMap<String, Object>(), ResponseCode.SUCCESS);
    }
}
