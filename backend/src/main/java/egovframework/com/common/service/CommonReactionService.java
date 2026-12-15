package egovframework.com.common.service;

import java.util.List;
import java.util.Map;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.domain.model.CommonBookmarkPageVO;
import egovframework.com.common.domain.model.CommonReactionStateVO;

/**
 * 문서 좋아요·북마크. 대상 종류는 DOCUMENT·NOTICE·WORKSPACE_POST(공유 링크 contentType과 같은 이름).
 * @author S-ERP
 * @since 2026.12.15
 * @version 1.0
 */
public interface CommonReactionService {
    /** 목표 상태(active)로 설정한다. 이미 그 상태여도 오류 없이 현재 상태를 돌려준다. */
    CommonReactionStateVO setReaction(LoginVO user, String targetType, Long targetId, String reactionType,
            boolean active) throws Exception;

    /** 내 북마크를 북마크한 순서 최신순으로 한 쪽(1~50건) 돌려준다. 삭제되었거나 열람할 수 없는 문서는 제목을 숨긴다. */
    CommonBookmarkPageVO listBookmarks(LoginVO user, int limit, Long beforeReactionId) throws Exception;

    /** 요청한 ID 순서대로 상태를 돌려준다. 행이 없는 대상은 0/false. 최대 100개. */
    Map<Long, CommonReactionStateVO> summarize(LoginVO user, String targetType, List<Long> targetIds)
            throws Exception;
}
