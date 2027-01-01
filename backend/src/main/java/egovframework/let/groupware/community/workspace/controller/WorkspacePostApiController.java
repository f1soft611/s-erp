package egovframework.let.groupware.community.workspace.controller;

import java.util.HashMap;
import java.util.List;

import javax.servlet.http.HttpServletResponse;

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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentLocationVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostPageVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostSaveRequestVO;
import egovframework.let.groupware.community.workspace.service.WorkspacePostService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1/groupware/workspace")
@Tag(name = "WorkspacePostApiController", description = "협업공간 글·댓글·첨부 API")
public class WorkspacePostApiController {

    private final ResultVoHelper resultVoHelper;
    private final WorkspacePostService postService;

    public WorkspacePostApiController(ResultVoHelper resultVoHelper, WorkspacePostService postService) {
        this.resultVoHelper = resultVoHelper;
        this.postService = postService;
    }

    @Operation(summary = "협업방 멘션 가능 사용자 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/rooms/{roomId}/mention-users")
    public ResultVO listMentionUsers(@PathVariable Long roomId, @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user)
            throws Exception {
        HashMap<String, Object> result = new HashMap<>();
        result.put("resultList", postService.listMentionUserIds(user, roomId));
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "협업방 댓글 위치 조회(알림용)", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/comments/{commentId}/location")
    public ResultVO locateComment(@PathVariable Long commentId, @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user)
            throws Exception {
        WorkspaceCommentLocationVO location = postService.locateComment(user, commentId);
        HashMap<String, Object> result = new HashMap<>();
        result.put("roomId", location.getRoomId());
        result.put("postId", location.getPostId());
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "협업방 글 단건 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/posts/{postId}")
    public ResultVO getPost(@PathVariable Long postId, @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user)
            throws Exception {
        HashMap<String, Object> result = new HashMap<>();
        result.put("item", postService.getPost(user, postId));
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "협업방 글 목록 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/rooms/{roomId}/posts")
    public ResultVO listPosts(@PathVariable Long roomId,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Long columnId,
            @RequestParam(required = false) Long groupFieldId,
            @RequestParam(required = false) String groupValue,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        WorkspacePostPageVO page = postService.listPosts(user, roomId, size, cursor, columnId, groupFieldId,
                groupValue);
        HashMap<String, Object> result = new HashMap<>();
        result.put("items", page.getItems());
        result.put("nextCursor", page.getNextCursor());
        result.put("totalCount", page.getTotalCount());
        result.put("columnCounts", page.getColumnCounts());
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "글 작성", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/rooms/{roomId}/posts")
    public ResponseEntity<ResultVO> createPost(@PathVariable Long roomId, @RequestBody WorkspacePostSaveRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return created("item", postService.createPost(user, roomId, request));
    }

    @Operation(summary = "글 수정", security = @SecurityRequirement(name = "Authorization"))
    @PutMapping("/posts/{postId}")
    public ResultVO updatePost(@PathVariable Long postId, @RequestBody WorkspacePostSaveRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return ok("item", postService.updatePost(user, postId, request));
    }

    @Operation(summary = "글 삭제(숨김)", security = @SecurityRequirement(name = "Authorization"))
    @DeleteMapping("/posts/{postId}")
    public ResultVO deletePost(@PathVariable Long postId, @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user)
            throws Exception {
        postService.deletePost(user, postId);
        return ok(null, null);
    }

    @Operation(summary = "칸반 항목 묶음 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/rooms/{roomId}/fields/{fieldId}/groups")
    public ResultVO listFieldGroups(@PathVariable Long roomId, @PathVariable Long fieldId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return ok("items", postService.listFieldGroups(user, roomId, fieldId));
    }

    @Operation(summary = "글의 항목 값 변경", security = @SecurityRequirement(name = "Authorization"))
    @PutMapping("/posts/{postId}/values")
    public ResultVO updateValues(@PathVariable Long postId, @RequestBody WorkspacePostSaveRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return ok("item", postService.updateValues(user, postId, request));
    }

    @Operation(summary = "표 보기 행 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/rooms/{roomId}/sheet")
    public ResultVO listSheet(@PathVariable Long roomId,
            @RequestParam(required = false, defaultValue = "1") int page,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String createdFrom,
            @RequestParam(required = false) String createdTo,
            @RequestParam(required = false) String filters,
            @RequestParam(required = false) String statusIds,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        WorkspacePostPageVO rows = postService.listSheet(user, roomId, page, keyword, createdFrom, createdTo, filters, statusIds);
        HashMap<String, Object> result = new HashMap<>();
        result.put("items", rows.getItems());
        result.put("total", rows.getTotalCount());
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "표 보기 일괄 저장", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/rooms/{roomId}/sheet")
    public ResultVO saveSheet(@PathVariable Long roomId,
            @RequestBody egovframework.let.groupware.community.workspace.domain.model.WorkspaceSheetSaveRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        postService.saveSheet(user, roomId, request);
        return ok(null, null);
    }

    @Operation(summary = "표 보기 엑셀 올리기", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/rooms/{roomId}/sheet/import")
    public ResultVO importSheet(@PathVariable Long roomId,
            @RequestBody egovframework.let.groupware.community.works.domain.model.WorksImportRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return ok("count", postService.importSheet(user, roomId, request.getRows()));
    }

    @Operation(summary = "카드 이동", security = @SecurityRequirement(name = "Authorization"))
    @PutMapping("/posts/{postId}/column")
    public ResultVO movePost(@PathVariable Long postId, @RequestBody WorkspacePostSaveRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return ok("item", postService.movePost(user, postId, request == null ? null : request.getColumnId()));
    }

    @Operation(summary = "글 첨부 업로드", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/posts/{postId}/attachments")
    public ResponseEntity<ResultVO> uploadPostAttachments(@PathVariable Long postId,
            @RequestParam("files") List<MultipartFile> files,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return created("items", postService.uploadAttachments(user, postId, null, files));
    }

    @Operation(summary = "글 첨부 삭제", security = @SecurityRequirement(name = "Authorization"))
    @DeleteMapping("/posts/{postId}/attachments/{fileId}")
    public ResultVO deletePostAttachment(@PathVariable Long postId, @PathVariable Long fileId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        postService.deleteAttachment(user, postId, null, fileId);
        return ok(null, null);
    }

    @Operation(summary = "글 첨부 내려받기", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/posts/{postId}/attachments/{fileId}/download")
    public void downloadPostAttachment(@PathVariable Long postId, @PathVariable Long fileId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user, HttpServletResponse response) throws Exception {
        postService.downloadAttachment(user, postId, null, fileId, response);
    }

    @Operation(summary = "댓글·답글 작성", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/posts/{postId}/comments")
    public ResponseEntity<ResultVO> addComment(@PathVariable Long postId, @RequestBody WorkspaceCommentSaveRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return created("item", postService.addComment(user, postId, request));
    }

    @Operation(summary = "댓글 수정", security = @SecurityRequirement(name = "Authorization"))
    @PutMapping("/posts/{postId}/comments/{commentId}")
    public ResultVO updateComment(@PathVariable Long postId, @PathVariable Long commentId,
            @RequestBody WorkspaceCommentSaveRequestVO request,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return ok("item", postService.updateComment(user, postId, commentId, request));
    }

    @Operation(summary = "댓글 삭제", security = @SecurityRequirement(name = "Authorization"))
    @DeleteMapping("/posts/{postId}/comments/{commentId}")
    public ResultVO deleteComment(@PathVariable Long postId, @PathVariable Long commentId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        postService.deleteComment(user, postId, commentId);
        return ok(null, null);
    }

    @Operation(summary = "댓글 첨부 업로드", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/posts/{postId}/comments/{commentId}/attachments")
    public ResponseEntity<ResultVO> uploadCommentAttachments(@PathVariable Long postId, @PathVariable Long commentId,
            @RequestParam("files") List<MultipartFile> files,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return created("items", postService.uploadAttachments(user, postId, commentId, files));
    }

    @Operation(summary = "댓글 첨부 삭제", security = @SecurityRequirement(name = "Authorization"))
    @DeleteMapping("/posts/{postId}/comments/{commentId}/attachments/{fileId}")
    public ResultVO deleteCommentAttachment(@PathVariable Long postId, @PathVariable Long commentId,
            @PathVariable Long fileId, @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        postService.deleteAttachment(user, postId, commentId, fileId);
        return ok(null, null);
    }

    @Operation(summary = "댓글 첨부 내려받기", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/posts/{postId}/comments/{commentId}/attachments/{fileId}/download")
    public void downloadCommentAttachment(@PathVariable Long postId, @PathVariable Long commentId,
            @PathVariable Long fileId, @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user,
            HttpServletResponse response) throws Exception {
        postService.downloadAttachment(user, postId, commentId, fileId, response);
    }

    private ResultVO ok(String key, Object value) {
        HashMap<String, Object> result = new HashMap<>();
        if (key != null) {
            result.put(key, value);
        }
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    private ResponseEntity<ResultVO> created(String key, Object value) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ok(key, value));
    }
}
