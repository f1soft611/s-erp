package egovframework.com.common.service;

import java.util.List;
import java.util.Map;

import egovframework.com.common.domain.model.CommentMentionUserVO;
import egovframework.com.common.domain.model.CommonCommentPageVO;
import egovframework.com.common.domain.model.CommonCommentVO;
import egovframework.com.common.domain.model.CommonCommentSearchVO;
import egovframework.let.common.dto.ListResult;

public interface CommonCommentService {
    List<CommonCommentVO> listComments(Long tenantId, String ownerType, Long ownerId) throws Exception;
    Map<Long, List<CommonCommentVO>> listCommentsByOwnerIds(Long tenantId, String ownerType, List<Long> ownerIds, Integer limit) throws Exception;
    Map<Long, CommonCommentPageVO> listCommentPagesByOwnerIds(Long tenantId, String ownerType, List<Long> ownerIds, Integer limit) throws Exception;

    /**
     * Returns the newest root comments, including their active descendants.
     * The default and explicit legacy value {@code limit=3} means three roots,
     * not three flattened rows; callers may request 1 through 100 roots.
     */
    CommonCommentPageVO listComments(Long tenantId, String ownerType, Long ownerId, Integer limit, Long beforeCommentId) throws Exception;
    ListResult<CommonCommentVO> listComments(CommonCommentSearchVO search) throws Exception;
    long countComments(Long tenantId, String ownerType, Long ownerId) throws Exception;
    Map<Long, Long> countCommentsByOwnerIds(Long tenantId, String ownerType, List<Long> ownerIds) throws Exception;
    CommonCommentVO createComment(Long tenantId, String ownerType, Long ownerId, String content, String writerId, String writerName, Long parentCommentId) throws Exception;
    CommonCommentVO updateComment(Long tenantId, Long commentId, String content, String actorId) throws Exception;
    CommonCommentVO updateComment(Long tenantId, Long commentId, String content, String actorId, String actorName) throws Exception;
    void deleteComment(Long tenantId, Long commentId, String actorId) throws Exception;
    void deleteComment(Long tenantId, Long commentId, String actorId, String actorName) throws Exception;

    /** 영업 문서 댓글 멘션 후보(해당 메뉴 READ 권한 보유 사용자, 요청자 제외). 영업 문서 외 ownerType은 400. */
    List<CommentMentionUserVO> listMentionUsers(Long tenantId, String loginCode, String ownerType) throws Exception;

    /**
     * 등록 요청의 멘션 대상을 검증해 알림 수신자 ID를 반환한다(요청자 제거, 중복 제거).
     * 멘션이 없으면 후보 조회 없이 빈 목록을 반환한다. 잘못된 입력·후보 밖 사용자는 400.
     */
    List<Long> resolveMentionRecipients(Long tenantId, String loginCode, String ownerType,
            List<Long> mentionedUserIds, boolean mentionAll) throws Exception;

    /** 저장된 댓글의 멘션 알림을 만든다. 알림 실패는 예외 종류만 로그로 남기고 전파하지 않는다. */
    void notifyMentions(Long tenantId, String ownerType, Long commentId, String content, List<Long> recipientUserIds);
}
