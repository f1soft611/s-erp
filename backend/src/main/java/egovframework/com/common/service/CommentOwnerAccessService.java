package egovframework.com.common.service;

import egovframework.com.cmm.LoginVO;

/**
 * 공통 댓글 대상별 접근 확인.
 * @author S-ERP
 * @since 2026.12.02
 * @version 1.0
 */
public interface CommentOwnerAccessService {

    /** 인증 401, 전용 경로 대상·미등록 대상 403, 메뉴 READ 없음 403, 문서 없음 404. */
    void requireAccess(LoginVO user, String ownerType, Long ownerId) throws Exception;

    /** 댓글의 ownerType/ownerId 조회. 없으면 404. */
    CommentOwnerRef resolveCommentOwner(Long tenantId, Long commentId) throws Exception;
}
