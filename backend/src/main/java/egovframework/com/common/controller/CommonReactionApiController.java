package egovframework.com.common.controller;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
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
import egovframework.com.common.domain.model.CommonBookmarkPageVO;
import egovframework.com.common.domain.model.CommonReactionStateVO;
import egovframework.com.common.service.CommonReactionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "CommonReactionApiController", description = "공통 좋아요·북마크 API")
public class CommonReactionApiController {

    private final ResultVoHelper resultVoHelper;
    private final CommonReactionService reactionService;

    public CommonReactionApiController(ResultVoHelper resultVoHelper, CommonReactionService reactionService) {
        this.resultVoHelper = resultVoHelper;
        this.reactionService = reactionService;
    }

    @Operation(summary = "좋아요·북마크 설정/해제", security = @SecurityRequirement(name = "Authorization"))
    @PutMapping("/common/reactions")
    public ResultVO setReaction(@RequestBody CommonReactionRequest request, @AuthenticationPrincipal LoginVO user)
            throws Exception {
        requireAuthenticated(user);
        if (request == null || !StringUtils.hasText(request.getTargetType()) || request.getTargetId() == null
                || !StringUtils.hasText(request.getReactionType()) || request.getActive() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "좋아요·북마크 요청 정보가 올바르지 않습니다.");
        }
        CommonReactionStateVO state = reactionService.setReaction(user, request.getTargetType(),
                request.getTargetId(), request.getReactionType(), request.getActive());
        Map<String, Object> resultMap = new HashMap<String, Object>();
        resultMap.put("item", state);
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    @Operation(summary = "좋아요·북마크 요약 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/common/reactions/summary")
    public ResultVO summarize(@RequestParam String targetType, @RequestParam(required = false) List<Long> ids,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<Long, CommonReactionStateVO> states = reactionService.summarize(user, targetType, ids);
        Map<String, Object> resultMap = new HashMap<String, Object>();
        resultMap.put("items", states);
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    @Operation(summary = "내 북마크 목록 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/common/reactions/bookmarks")
    public ResultVO listBookmarks(@RequestParam(defaultValue = "20") int limit,
            @RequestParam(required = false) Long beforeReactionId, @AuthenticationPrincipal LoginVO user)
            throws Exception {
        requireAuthenticated(user);
        CommonBookmarkPageVO page = reactionService.listBookmarks(user, limit, beforeReactionId);
        Map<String, Object> resultMap = new HashMap<String, Object>();
        resultMap.put("resultList", page.getItems());
        resultMap.put("hasNext", page.isHasNext());
        resultMap.put("nextBeforeReactionId", page.getNextBeforeReactionId());
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, ResponseCode.AUTH_ERROR.getMessage());
        }
    }

    public static class CommonReactionRequest {
        private String targetType;
        private Long targetId;
        private String reactionType;
        private Boolean active;

        public String getTargetType() { return targetType; }
        public void setTargetType(String targetType) { this.targetType = targetType; }
        public Long getTargetId() { return targetId; }
        public void setTargetId(Long targetId) { this.targetId = targetId; }
        public String getReactionType() { return reactionType; }
        public void setReactionType(String reactionType) { this.reactionType = reactionType; }
        public Boolean getActive() { return active; }
        public void setActive(Boolean active) { this.active = active; }
    }
}
