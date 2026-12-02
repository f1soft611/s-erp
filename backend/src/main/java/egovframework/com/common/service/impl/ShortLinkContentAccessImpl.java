package egovframework.com.common.service.impl;

import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.service.CommentOwner;
import egovframework.com.common.service.CommentOwnerAccessService;
import egovframework.com.common.service.ShortLinkContentAccess;
import egovframework.let.groupware.approval.write.service.DocumentApprovalWriteService;
import egovframework.let.groupware.community.notice.domain.model.NoticeBoardPostVO;
import egovframework.let.groupware.community.notice.service.NoticeBoardService;

@Service
public class ShortLinkContentAccessImpl implements ShortLinkContentAccess {
    private final DocumentApprovalWriteService documents;
    private final NoticeBoardService notices;
    private final CommentOwnerAccessService sales;

    public ShortLinkContentAccessImpl(DocumentApprovalWriteService documents, NoticeBoardService notices,
            CommentOwnerAccessService sales) {
        this.documents = documents;
        this.notices = notices;
        this.sales = sales;
    }

    @Override
    public void requireReadable(LoginVO user, String contentType, Long contentId) throws Exception {
        if ("DOCUMENT".equals(contentType)) {
            if (documents.listDocuments(user, "ALL", null, contentId).stream()
                    .noneMatch(item -> contentId.equals(item.getElectronicApprovalId()))) {
                throw unavailable();
            }
        } else if ("NOTICE".equals(contentType)) {
            NoticeBoardPostVO post = notices.getPost(user.getTenantId(), contentId);
            if (post == null || !contentId.equals(post.getPostId()) || "Y".equalsIgnoreCase(post.getIsDeleted())) {
                throw unavailable();
            }
        } else if (CommentOwner.fromName(contentType) != null
                && CommentOwner.fromName(contentType).name().equals(contentType)) {
            sales.requireAccess(user, contentType, contentId);
        } else {
            throw unavailable();
        }
    }

    @Override
    public Map<String, Object> noticePreview(LoginVO user, Long contentId) throws Exception {
        NoticeBoardPostVO post = notices.getPost(user.getTenantId(), contentId);
        if (post == null || !contentId.equals(post.getPostId()) || "Y".equalsIgnoreCase(post.getIsDeleted())) {
            throw unavailable();
        }
        Map<String, Object> preview = new HashMap<String, Object>();
        preview.put("postId", post.getPostId());
        preview.put("title", post.getTitle());
        preview.put("writerName", post.getWriterName());
        preview.put("noticeGubunCode", post.getNoticeGubunCode());
        preview.put("contentsText", post.getContentsText());
        preview.put("contentsHtml", post.getContentsHtml());
        preview.put("contents", post.getContents());
        return preview;
    }

    private static ResponseStatusException unavailable() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "접근할 수 없는 링크입니다.");
    }
}
