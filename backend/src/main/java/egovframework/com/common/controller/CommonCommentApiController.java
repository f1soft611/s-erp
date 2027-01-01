package egovframework.com.common.controller;

import java.util.HashMap;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.domain.model.CommonCommentVO;
import egovframework.com.common.domain.model.CommonCommentPageVO;
import egovframework.com.common.domain.model.CommonCommentSearchVO;
import egovframework.com.common.service.CommentOwnerAccessService;
import egovframework.com.common.service.CommentOwnerRef;
import egovframework.com.common.service.CommonCommentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "CommonCommentApiController", description = "공통 댓글 API")
public class CommonCommentApiController {

    private final ResultVoHelper resultVoHelper;
    private final CommonCommentService commonCommentService;
    private final CommentOwnerAccessService commentOwnerAccessService;

    public CommonCommentApiController(ResultVoHelper resultVoHelper, CommonCommentService commonCommentService,
            CommentOwnerAccessService commentOwnerAccessService) {
        this.resultVoHelper = resultVoHelper;
        this.commonCommentService = commonCommentService;
        this.commentOwnerAccessService = commentOwnerAccessService;
    }

    @Operation(summary = "공통 댓글 목록 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/common/comments")
    public ResultVO listComments(
            @ModelAttribute CommonCommentSearchVO search,
            @RequestParam(defaultValue = "3") Integer limit,
            @RequestParam(required = false) Integer pageUnit,
            @RequestParam(required = false) Long beforeCommentId,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        if (search.getOwnerType() == null || search.getOwnerId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "댓글 대상 정보가 올바르지 않습니다.");
        }
        commentOwnerAccessService.requireAccess(user, search.getOwnerType(), search.getOwnerId());
        search.setTenantId(user.getTenantId());
        // 요청한 건수를 그대로 서비스에 전달한다. search.getRecordCountPerPage()는 기본값(10)이라 limit을 무시한다.
        int effectiveLimit = pageUnit != null ? pageUnit : limit;
        search.setPageUnit(effectiveLimit);
        search.setBeforeCommentId(beforeCommentId);
        HashMap<String, Object> resultMap = new HashMap<>();
        CommonCommentPageVO commentPage = commonCommentService.listComments(
            user.getTenantId(), search.getOwnerType(), search.getOwnerId(),
            effectiveLimit, beforeCommentId);
        List<CommonCommentVO> comments = commentPage.getComments();
        resultMap.put("resultList", comments);
        resultMap.put("comments", comments);
        resultMap.put("hasPrevious", commentPage.isHasPrevious());
        resultMap.put("nextBeforeCommentId", commentPage.getNextBeforeCommentId());
        resultMap.put("resultCnt", commentPage.getResultCnt());
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    @Operation(summary = "공통 댓글 등록", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/common/comments")
    public ResponseEntity<ResultVO> createComment(
            @RequestBody CommonCommentCreateRequest request,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        if (request == null || !StringUtils.hasText(request.getOwnerType()) || request.getOwnerId() == null || !StringUtils.hasText(request.getContent())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "댓글 정보가 올바르지 않습니다.");
        }
        commentOwnerAccessService.requireAccess(user, request.getOwnerType(), request.getOwnerId());
        // 멘션 대상은 저장 전에 검증해 잘못된 요청이 댓글을 남기지 않게 한다.
        List<Long> mentionRecipients = commonCommentService.resolveMentionRecipients(user.getTenantId(), user.getId(),
                request.getOwnerType(), request.getMentionedUserIds(), request.isMentionAll());

        CommonCommentVO created = commonCommentService.createComment(user.getTenantId(), request.getOwnerType(), request.getOwnerId(),
                request.getContent(), user.getId(), user.getName(), request.getParentCommentId());
        // 알림은 댓글 저장(트랜잭션 종료) 이후에 만들고, 실패해도 댓글은 유지한다.
        if (!mentionRecipients.isEmpty()) {
            commonCommentService.notifyMentions(user.getTenantId(), request.getOwnerType(), created.getCommentId(),
                    request.getContent(), mentionRecipients);
        }
        HashMap<String, Object> resultMap = new HashMap<>();
        resultMap.put("item", created);
        resultMap.put("message", "댓글이 등록되었습니다.");
        return ResponseEntity.status(HttpStatus.CREATED).body(resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS));
    }

    @Operation(summary = "공통 댓글 멘션 후보 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/common/comments/mention-users")
    public ResultVO listMentionUsers(
            @RequestParam String ownerType,
            @RequestParam Long ownerId,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        commentOwnerAccessService.requireAccess(user, ownerType, ownerId);
        HashMap<String, Object> resultMap = new HashMap<>();
        resultMap.put("resultList", commonCommentService.listMentionUsers(user.getTenantId(), user.getId(), ownerType));
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    @Operation(summary = "공통 댓글 수정", security = @SecurityRequirement(name = "Authorization"))
    @PutMapping("/common/comments/{commentId}")
    public ResponseEntity<ResultVO> updateComment(
            @PathVariable Long commentId,
            @RequestBody CommonCommentUpdateRequest request,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        if (commentId == null || request == null || !StringUtils.hasText(request.getContent())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "댓글 수정 정보가 올바르지 않습니다.");
        }
        CommentOwnerRef owner = requireMutableComment(user, commentId);
        List<Long> mentionRecipients = commonCommentService.resolveMentionRecipients(user.getTenantId(), user.getId(),
                owner.getOwnerType(), request.getMentionedUserIds(), request.isMentionAll());

        CommonCommentVO updated = commonCommentService.updateComment(user.getTenantId(), commentId, request.getContent(), user.getId(), user.getName());
        // 이미 알림을 받은 사람은 알림 테이블에서 중복이 걸러져 새로 태그한 사람에게만 간다.
        if (!mentionRecipients.isEmpty()) {
            commonCommentService.notifyMentions(user.getTenantId(), owner.getOwnerType(), commentId,
                    request.getContent(), mentionRecipients);
        }
        HashMap<String, Object> resultMap = new HashMap<>();
        resultMap.put("item", updated);
        resultMap.put("message", "댓글이 수정되었습니다.");
        return ResponseEntity.ok(resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS));
    }

    @Operation(summary = "공통 댓글 삭제", security = @SecurityRequirement(name = "Authorization"))
    @DeleteMapping("/common/comments/{commentId}")
    public ResultVO deleteComment(
            @PathVariable Long commentId,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        requireMutableComment(user, commentId);
        commonCommentService.deleteComment(user.getTenantId(), commentId, user.getId(), user.getName());
        HashMap<String, Object> resultMap = new HashMap<>();
        resultMap.put("message", "댓글이 삭제되었습니다.");
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, ResponseCode.AUTH_ERROR.getMessage());
        }
    }

    /** 수정·삭제 대상 댓글의 소유 대상을 확인해 접근 권한을 검사하고, 시스템 댓글은 거부한다. */
    private CommentOwnerRef requireMutableComment(LoginVO user, Long commentId) throws Exception {
        CommentOwnerRef owner = commentOwnerAccessService.resolveCommentOwner(user.getTenantId(), commentId);
        commentOwnerAccessService.requireAccess(user, owner.getOwnerType(), owner.getOwnerId());
        if ("SYSTEM".equalsIgnoreCase(owner.getCommentType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "시스템 댓글은 수정하거나 삭제할 수 없습니다.");
        }
        return owner;
    }

    public static class CommonCommentCreateRequest {
        private String ownerType;
        private Long ownerId;
        private String content;
        private Long parentCommentId;
        private List<Long> mentionedUserIds;
        private boolean mentionAll;

        public String getOwnerType() { return ownerType; }
        public void setOwnerType(String ownerType) { this.ownerType = ownerType; }
        public Long getOwnerId() { return ownerId; }
        public void setOwnerId(Long ownerId) { this.ownerId = ownerId; }
        public String getContent() { return content; }
        public void setContent(String content) { this.content = content; }
        public Long getParentCommentId() { return parentCommentId; }
        public void setParentCommentId(Long parentCommentId) { this.parentCommentId = parentCommentId; }
        public List<Long> getMentionedUserIds() { return mentionedUserIds; }
        public void setMentionedUserIds(List<Long> mentionedUserIds) { this.mentionedUserIds = mentionedUserIds; }
        public boolean isMentionAll() { return mentionAll; }
        public void setMentionAll(boolean mentionAll) { this.mentionAll = mentionAll; }
    }

    public static class CommonCommentUpdateRequest {
        private String content;
        private List<Long> mentionedUserIds;
        private boolean mentionAll;

        public String getContent() { return content; }
        public void setContent(String content) { this.content = content; }
        public List<Long> getMentionedUserIds() { return mentionedUserIds; }
        public void setMentionedUserIds(List<Long> mentionedUserIds) { this.mentionedUserIds = mentionedUserIds; }
        public boolean isMentionAll() { return mentionAll; }
        public void setMentionAll(boolean mentionAll) { this.mentionAll = mentionAll; }
    }
}
