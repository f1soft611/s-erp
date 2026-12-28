package egovframework.com.common.controller;

import java.util.HashMap;

import javax.servlet.http.HttpServletResponse;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.domain.model.CommonFileVO;
import egovframework.com.common.service.CommentOwnerAccessService;
import egovframework.com.common.service.CommentOwnerRef;
import egovframework.com.common.service.CommentOwner;
import egovframework.com.common.service.CommonFileService;
import egovframework.com.common.service.DocumentFileAccessService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "CommonFileApiController", description = "공통 파일 API")
public class CommonFileApiController {

    private static final java.util.Set<String> PROTECTED_OWNER_TYPES = new java.util.HashSet<>(
            java.util.Arrays.asList("APPROVAL", "APPROVAL_COMMENT", "WORKSPACE", "WORKSPACE_COMMENT",
                    "DIRECT_MESSAGE"));

    private final ResultVoHelper resultVoHelper;
    private final CommonFileService commonFileService;

    private static final String COMMENT_SUFFIX = "_COMMENT";

    private final CommentOwnerAccessService commentOwnerAccessService;
    private final DocumentFileAccessService documentFileAccessService;

    public CommonFileApiController(ResultVoHelper resultVoHelper, CommonFileService commonFileService) {
        this(resultVoHelper, commonFileService, null, null);
    }

    public CommonFileApiController(ResultVoHelper resultVoHelper, CommonFileService commonFileService,
            CommentOwnerAccessService commentOwnerAccessService) {
        this(resultVoHelper, commonFileService, commentOwnerAccessService, null);
    }

    @Autowired
    public CommonFileApiController(ResultVoHelper resultVoHelper, CommonFileService commonFileService,
            CommentOwnerAccessService commentOwnerAccessService,
            DocumentFileAccessService documentFileAccessService) {
        this.resultVoHelper = resultVoHelper;
        this.commonFileService = commonFileService;
        this.commentOwnerAccessService = commentOwnerAccessService;
        this.documentFileAccessService = documentFileAccessService;
    }

    @Operation(summary = "공통 파일 목록 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/common/files")
    public ResultVO listFiles(
            @RequestParam String ownerType,
            @RequestParam Long ownerId,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        requireNonApprovalOwnerType(ownerType);
        requireSalesCommentAccess(user, ownerType, ownerId, false);
        requireDocumentFileAccess(user, ownerType, ownerId, false);
        HashMap<String, Object> resultMap = new HashMap<>();
        resultMap.put("resultList", commonFileService.listFiles(user.getTenantId(), ownerType, ownerId));
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    @Operation(summary = "공통 파일 업로드", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/common/files/upload")
    public ResponseEntity<ResultVO> uploadFile(
            @RequestParam String ownerType,
            @RequestParam Long ownerId,
            @RequestParam(required = false) String uploaderId,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        requireNonApprovalOwnerType(ownerType);
        requireSalesCommentAccess(user, ownerType, ownerId, false);
        requireDocumentFileAccess(user, ownerType, ownerId, true);
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "업로드할 파일이 없습니다.");
        }

        CommonFileVO uploaded = commonFileService.uploadFile(user.getTenantId(), ownerType, ownerId, file,
                uploaderId == null ? user.getId() : uploaderId);
        HashMap<String, Object> resultMap = new HashMap<>();
        resultMap.put("item", uploaded);
        resultMap.put("message", "첨부파일이 업로드되었습니다.");
        return ResponseEntity.status(HttpStatus.CREATED).body(resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS));
    }

    @Operation(summary = "공통 파일 삭제", security = @SecurityRequirement(name = "Authorization"))
    @DeleteMapping("/common/files/{fileId}")
    public ResultVO deleteFile(
            @PathVariable Long fileId,
            @RequestParam(required = false) String ownerType,
            @RequestParam(required = false) Long ownerId,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        if (hasPartialOwner(ownerType, ownerId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "첨부 파일 소유 정보가 올바르지 않습니다.");
        }
        requireNonApprovalOwnerType(ownerType);
        requireSalesCommentAccess(user, fileId, ownerType, ownerId, true);
        requireDocumentFileAccess(user, fileId, ownerType, ownerId, true);
        if (StringUtils.hasText(ownerType) && ownerId != null) {
            commonFileService.deleteFile(user.getTenantId(), ownerType, ownerId, fileId);
        } else {
            commonFileService.deleteFile(user.getTenantId(), fileId);
        }
        HashMap<String, Object> resultMap = new HashMap<>();
        resultMap.put("message", "첨부파일이 삭제되었습니다.");
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    @Operation(summary = "공통 파일 다운로드", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/common/files/{fileId}/download")
    public void downloadFile(
            @PathVariable Long fileId,
            @RequestParam(required = false) String ownerType,
            @RequestParam(required = false) Long ownerId,
            @AuthenticationPrincipal LoginVO user,
            HttpServletResponse response) throws Exception {
        requireAuthenticated(user);
        if (hasPartialOwner(ownerType, ownerId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "첨부 파일 소유 정보가 올바르지 않습니다.");
        }
        requireNonApprovalOwnerType(ownerType);
        requireSalesCommentAccess(user, fileId, ownerType, ownerId, false);
        requireDocumentFileAccess(user, fileId, ownerType, ownerId, false);
        if (StringUtils.hasText(ownerType) && ownerId != null) {
            commonFileService.downloadFile(user.getTenantId(), ownerType, ownerId, fileId, response);
        } else {
            commonFileService.downloadFile(user.getTenantId(), fileId, response);
        }
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, ResponseCode.AUTH_ERROR.getMessage());
        }
    }

    /** 영업 문서 댓글 첨부(소유 유형 SALES_*_COMMENT)는 댓글이 속한 문서의 메뉴 READ 권한을 요구한다. */
    private void requireSalesCommentAccess(LoginVO user, String ownerType, Long ownerId, boolean authorOnly) throws Exception {
        if (!StringUtils.hasText(ownerType)) {
            return;
        }
        String normalized = ownerType.trim().toUpperCase();
        if (!normalized.endsWith(COMMENT_SUFFIX)) {
            return;
        }
        String documentType = normalized.substring(0, normalized.length() - COMMENT_SUFFIX.length());
        if (CommentOwner.fromName(documentType) == null) {
            return;
        }
        if (ownerId == null || commentOwnerAccessService == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "전용 권한 확인 경로가 필요한 첨부입니다.");
        }
        CommentOwnerRef comment = commentOwnerAccessService.resolveCommentOwner(user.getTenantId(), ownerId);
        if (!documentType.equalsIgnoreCase(comment.getOwnerType())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "댓글을 찾을 수 없습니다.");
        }
        if ("SYSTEM".equalsIgnoreCase(comment.getCommentType())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "시스템 댓글에는 첨부를 사용할 수 없습니다.");
        }
        commentOwnerAccessService.requireAccess(user, documentType, comment.getOwnerId());
        if (authorOnly && (comment.getWriterId() == null || !comment.getWriterId().equals(user.getId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "댓글 작성자만 첨부를 삭제할 수 있습니다.");
        }
    }

    /** 소유 정보 없이 파일 ID만 온 요청은 저장된 소유 유형으로 같은 검사를 적용한다. */
    private void requireSalesCommentAccess(LoginVO user, Long fileId, String ownerType, Long ownerId,
            boolean authorOnly) throws Exception {
        if (StringUtils.hasText(ownerType) && ownerId != null) {
            requireSalesCommentAccess(user, ownerType, ownerId, authorOnly);
            return;
        }
        CommonFileVO stored = commonFileService.findFile(user.getTenantId(), fileId);
        if (stored != null) {
            requireSalesCommentAccess(user, stored.getOwnerType(), stored.getOwnerId(), authorOnly);
        }
    }

    /** 수주(SALES_ORDER) 등 업무 문서 첨부는 문서 존재·상태를 확인한다. 다른 소유 유형은 검사하지 않는다. */
    private void requireDocumentFileAccess(LoginVO user, String ownerType, Long ownerId, boolean write) throws Exception {
        if (documentFileAccessService == null || !StringUtils.hasText(ownerType)) {
            return;
        }
        documentFileAccessService.requireFileAccess(user.getTenantId(), ownerType, ownerId, write);
    }

    private void requireDocumentFileAccess(LoginVO user, Long fileId, String ownerType, Long ownerId, boolean write)
            throws Exception {
        if (documentFileAccessService == null) {
            return;
        }
        if (StringUtils.hasText(ownerType) && ownerId != null) {
            requireDocumentFileAccess(user, ownerType, ownerId, write);
            return;
        }
        CommonFileVO stored = commonFileService.findFile(user.getTenantId(), fileId);
        if (stored != null) {
            requireDocumentFileAccess(user, stored.getOwnerType(), stored.getOwnerId(), write);
        }
    }

    private boolean hasPartialOwner(String ownerType, Long ownerId) {
        return StringUtils.hasText(ownerType) != (ownerId != null);
    }

    private void requireNonApprovalOwnerType(String ownerType) {
        if (StringUtils.hasText(ownerType)
                && PROTECTED_OWNER_TYPES.contains(ownerType.trim().toUpperCase())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "전용 권한 확인 경로가 필요한 첨부입니다.");
        }
    }
}
