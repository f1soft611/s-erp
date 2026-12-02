package egovframework.com.common.service.impl;

import java.util.HashMap;
import java.util.Map;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.common.domain.model.CommonCommentVO;
import egovframework.com.common.domain.repository.CommentOwnerDAO;
import egovframework.com.common.domain.repository.CommonCommentDAO;
import egovframework.com.common.service.CommentOwner;
import egovframework.com.common.service.CommentOwnerAccessService;
import egovframework.com.common.service.CommentOwnerRef;
import egovframework.let.system.history.service.SystemHistoryAccessGuard;

@Service("commentOwnerAccessService")
public class CommentOwnerAccessServiceImpl extends EgovAbstractServiceImpl implements CommentOwnerAccessService {

    /** 레거시로 공통 API를 쓰는 대상(프론트 useNoticeComments). 권한 확인 없이 기존 동작을 유지한다. */
    private static final String LEGACY_NOTICE = "NOTICE";

    private final SystemHistoryAccessGuard accessGuard;
    private final CommentOwnerDAO commentOwnerDAO;
    private final CommonCommentDAO commonCommentDAO;

    @Autowired
    public CommentOwnerAccessServiceImpl(SystemHistoryAccessGuard accessGuard, CommentOwnerDAO commentOwnerDAO,
            CommonCommentDAO commonCommentDAO) {
        this.accessGuard = accessGuard;
        this.commentOwnerDAO = commentOwnerDAO;
        this.commonCommentDAO = commonCommentDAO;
    }

    @Override
    public void requireAccess(LoginVO user, String ownerType, Long ownerId) throws Exception {
        if (user == null || user.getTenantId() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, ResponseCode.AUTH_ERROR.getMessage());
        }
        String normalized = ownerType == null ? "" : ownerType.trim().toUpperCase();
        if ("APPROVAL".equals(normalized) || "APPROVAL_COMMENT".equals(normalized)
                || "WORKSPACE".equals(normalized) || "WORKSPACE_COMMENT".equals(normalized)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "전용 권한 확인 경로가 필요한 댓글입니다.");
        }
        if (LEGACY_NOTICE.equals(normalized)) {
            return;
        }
        CommentOwner owner = CommentOwner.fromName(normalized);
        if (owner == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, ResponseCode.AUTH_ERROR.getMessage());
        }
        accessGuard.requireRead(user, owner.getMenuPath());
        if (ownerId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "댓글 대상 정보가 올바르지 않습니다.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", user.getTenantId());
        params.put("ownerType", owner.name());
        params.put("ownerId", ownerId);
        if (!commentOwnerDAO.selectOwnerExists(params)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "댓글 대상 문서를 찾을 수 없습니다.");
        }
    }

    @Override
    public CommentOwnerRef resolveCommentOwner(Long tenantId, Long commentId) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("commentId", commentId);
        CommonCommentVO comment = commonCommentDAO.selectCommonCommentById(params);
        if (comment == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "댓글을 찾을 수 없습니다.");
        }
        return new CommentOwnerRef(comment.getOwnerType(), comment.getOwnerId(), comment.getCommentType(),
                comment.getWriterId());
    }
}
