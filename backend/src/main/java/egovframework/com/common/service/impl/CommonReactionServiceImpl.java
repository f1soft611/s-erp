package egovframework.com.common.service.impl;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.domain.model.CommonBookmarkItemVO;
import egovframework.com.common.domain.model.CommonBookmarkPageVO;
import egovframework.com.common.domain.model.CommonReactionStateVO;
import egovframework.com.common.domain.repository.CommonReactionDAO;
import egovframework.com.common.service.CommonReactionService;
import egovframework.com.common.service.ShortLinkContentAccess;

@Service
public class CommonReactionServiceImpl implements CommonReactionService {
    static final int MAX_SUMMARY_IDS = 100;
    static final int MAX_BOOKMARK_LIMIT = 50;
    private static final List<String> TARGET_TYPES = Arrays.asList("DOCUMENT", "NOTICE", "WORKSPACE_POST", "ARCHIVE_FILE");
    private static final List<String> REACTION_TYPES = Arrays.asList("LIKE", "BOOKMARK");

    private final CommonReactionDAO reactionDAO;
    private final ShortLinkContentAccess contentAccess;

    public CommonReactionServiceImpl(CommonReactionDAO reactionDAO, ShortLinkContentAccess contentAccess) {
        this.reactionDAO = reactionDAO;
        this.contentAccess = contentAccess;
    }

    @Override
    @Transactional
    public CommonReactionStateVO setReaction(LoginVO user, String targetType, Long targetId, String reactionType,
            boolean active) throws Exception {
        requireTarget(targetType);
        if (targetId == null || targetId <= 0 || !REACTION_TYPES.contains(reactionType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "좋아요·북마크 대상 정보가 올바르지 않습니다.");
        }
        contentAccess.requireReadable(user, targetType, targetId);
        Map<String, Object> params = baseParams(user, targetType);
        params.put("targetId", targetId);
        params.put("reactionType", reactionType);
        if (active) {
            reactionDAO.insertReaction(params);
        } else {
            reactionDAO.deleteReaction(params);
        }
        Map<Long, CommonReactionStateVO> states = summarize(user, targetType, Collections.singletonList(targetId));
        return states.get(targetId);
    }

    @Override
    public CommonBookmarkPageVO listBookmarks(LoginVO user, int limit, Long beforeReactionId) throws Exception {
        if (limit < 1 || limit > MAX_BOOKMARK_LIMIT) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "북마크 조회 건수가 올바르지 않습니다.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", user.getTenantId());
        params.put("userId", user.getId());
        params.put("limit", limit + 1);
        params.put("beforeReactionId", beforeReactionId);
        List<CommonBookmarkItemVO> rows = reactionDAO.selectBookmarks(params);
        boolean hasNext = rows.size() > limit;
        List<CommonBookmarkItemVO> items = new ArrayList<CommonBookmarkItemVO>(hasNext ? rows.subList(0, limit) : rows);
        for (CommonBookmarkItemVO item : items) {
            if (item.isAvailable() && !isReadable(user, item)) {
                item.setAvailable(false);
            }
            if (!item.isAvailable()) {
                item.setTitle(null);
            }
        }
        CommonBookmarkPageVO page = new CommonBookmarkPageVO();
        page.setItems(items);
        page.setHasNext(hasNext);
        page.setNextBeforeReactionId(hasNext ? items.get(items.size() - 1).getReactionId() : null);
        return page;
    }

    private boolean isReadable(LoginVO user, CommonBookmarkItemVO item) {
        try {
            contentAccess.requireReadable(user, item.getTargetType(), item.getTargetId());
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    public Map<Long, CommonReactionStateVO> summarize(LoginVO user, String targetType, List<Long> targetIds)
            throws Exception {
        requireTarget(targetType);
        Map<Long, CommonReactionStateVO> result = new LinkedHashMap<Long, CommonReactionStateVO>();
        if (targetIds == null || targetIds.isEmpty()) {
            return result;
        }
        if (targetIds.size() > MAX_SUMMARY_IDS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "한 번에 조회할 수 있는 대상은 100개까지입니다.");
        }
        Map<String, Object> params = baseParams(user, targetType);
        params.put("targetIds", targetIds);
        Map<Long, CommonReactionStateVO> found = new HashMap<Long, CommonReactionStateVO>();
        for (CommonReactionStateVO row : reactionDAO.selectReactionSummary(params)) {
            found.put(row.getTargetId(), row);
        }
        for (Long id : targetIds) {
            CommonReactionStateVO state = found.get(id);
            if (state == null) {
                state = new CommonReactionStateVO();
                state.setTargetId(id);
            }
            state.setTargetType(targetType);
            result.put(id, state);
        }
        return result;
    }

    private static void requireTarget(String targetType) {
        if (!TARGET_TYPES.contains(targetType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "지원하지 않는 대상 종류입니다.");
        }
    }

    private static Map<String, Object> baseParams(LoginVO user, String targetType) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", user.getTenantId());
        params.put("userId", user.getId());
        params.put("targetType", targetType);
        return params;
    }
}
