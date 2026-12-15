package egovframework.let.system.history.change.service.impl;

import java.util.HashMap;
import java.util.Map;

import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

import egovframework.com.common.domain.repository.CommonCommentDAO;
import egovframework.com.common.service.CommentOwner;
import egovframework.let.system.history.change.service.ChangeDoc;

/**
 * 업무 변경 이력이 기록될 때 공통 댓글 테이블에 SYSTEM 댓글을 남긴다.
 * 실패 시 예외를 던지며, 호출자(이력 서비스)가 별도 savepoint 로 감싸 이력 행을 보호한다.
 * @author S-ERP
 * @since 2026.12.02
 * @version 1.0
 */
@Component("systemCommentWriter")
public class SystemCommentWriter {

    private static final String SYSTEM_COMMENT_TYPE = "SYSTEM";

    private final CommonCommentDAO commentDao;

    public SystemCommentWriter(CommonCommentDAO commentDao) {
        this.commentDao = commentDao;
    }

    /** 공통 댓글 대상으로 등록된 문서 종류인지 확인한다(공지사항·협업공간 글 포함). */
    public boolean supports(ChangeDoc doc) {
        return ownerType(doc) != null;
    }

    /**
     * 시스템 댓글을 남길 댓글 소유 유형. 업무 문서는 ChangeDoc 이름이 곧 owner_type 이다.
     * 공지사항은 NOTICE, 협업공간 글은 WORKSPACE 댓글 저장소를 쓰므로 따로 매핑한다.
     * 전자결재 문서·자료실은 댓글 영역에 시스템 댓글을 남기지 않는다.
     */
    static String ownerType(ChangeDoc doc) {
        if (doc == null) {
            return null;
        }
        if (doc == ChangeDoc.NOTICE) {
            return "NOTICE";
        }
        if (doc == ChangeDoc.WORKSPACE_POST) {
            return "WORKSPACE";
        }
        return CommentOwner.fromName(doc.name()) != null ? doc.name() : null;
    }

    public void record(ChangeDoc doc, Long tenantId, String userId, Long docId, String docNo, String action)
            throws Exception {
        if (!supports(doc) || tenantId == null || docId == null || userId == null || userId.trim().isEmpty()) {
            return;
        }
        String verb;
        String eventType;
        if ("CREATE".equals(action)) {
            verb = "등록했습니다.";
            eventType = "DOC_CREATED";
        } else if ("UPDATE".equals(action)) {
            verb = "변경했습니다.";
            eventType = "DOC_UPDATED";
        } else if ("DELETE".equals(action)) {
            verb = "삭제했습니다.";
            eventType = "DOC_DELETED";
        } else {
            return;
        }
        StringBuilder content = new StringBuilder();
        content.append(HtmlUtils.htmlEscape(doc.getLabel())).append("을(를) ").append(verb);
        if (docNo != null && !docNo.trim().isEmpty()) {
            content.append(" (번호: ").append(HtmlUtils.htmlEscape(docNo.trim())).append(')');
        }

        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("ownerType", ownerType(doc));
        params.put("ownerId", docId);
        params.put("commentType", SYSTEM_COMMENT_TYPE);
        params.put("eventType", eventType);
        params.put("content", content.toString());
        params.put("writerId", userId);
        params.put("writerName", writerName(tenantId, userId));
        commentDao.insertSystemComment(params);
    }

    private String writerName(Long tenantId, String userId) {
        try {
            Map<String, Object> params = new HashMap<String, Object>();
            params.put("tenantId", tenantId);
            params.put("loginCode", userId);
            String name = commentDao.selectWriterNameByLoginCode(params);
            if (name != null && !name.trim().isEmpty()) {
                return name.trim();
            }
        } catch (Exception e) {
            // 이름 조회 실패는 로그인 코드로 대체한다.
        }
        return userId;
    }
}
