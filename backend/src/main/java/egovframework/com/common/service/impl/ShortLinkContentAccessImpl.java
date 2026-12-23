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
import egovframework.let.groupware.community.archive.service.ArchiveBoardService;
import egovframework.let.groupware.community.notice.domain.model.NoticeBoardPostVO;
import egovframework.let.groupware.community.notice.service.NoticeBoardService;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostVO;
import egovframework.let.groupware.community.workspace.service.WorkspacePostService;

@Service
public class ShortLinkContentAccessImpl implements ShortLinkContentAccess {
    private final DocumentApprovalWriteService documents;
    private final NoticeBoardService notices;
    private final CommentOwnerAccessService sales;
    private final WorkspacePostService workspacePosts;
    private final ArchiveBoardService archive;

    public ShortLinkContentAccessImpl(DocumentApprovalWriteService documents, NoticeBoardService notices,
            CommentOwnerAccessService sales, WorkspacePostService workspacePosts, ArchiveBoardService archive) {
        this.archive = archive;
        this.workspacePosts = workspacePosts;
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
        } else if ("WORKSPACE_POST".equals(contentType)) {
            // 메뉴 read 권한과 방 구성원 여부를 getPost가 판정한다(없음·비구성원은 404, 권한 없음은 403).
            WorkspacePostVO post = workspacePosts.getPost(user, contentId);
            if (post == null || !contentId.equals(post.getPostId())) {
                throw unavailable();
            }
        } else if ("ARCHIVE_FILE".equals(contentType)) {
            archive.requireReadableFile(user, contentId);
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

    @Override
    public Map<String, Object> workspacePostPreview(LoginVO user, Long contentId) throws Exception {
        WorkspacePostVO post = workspacePosts.getPost(user, contentId);
        if (post == null || !contentId.equals(post.getPostId())) {
            throw unavailable();
        }
        Map<String, Object> preview = new HashMap<String, Object>();
        preview.put("postId", post.getPostId());
        preview.put("roomId", post.getRoomId());
        preview.put("title", post.getTitle());
        preview.put("docNo", post.getDocNo());
        preview.put("writerName", post.getWriterName());
        preview.put("bodyText", toPlainText(post.getBody()));
        return preview;
    }

    /** 미리보기용 본문: script/style 블록과 태그를 지우고 공백을 줄여 200자로 자른다. */
    static String toPlainText(String html) {
        if (html == null) {
            return "";
        }
        String text = html.replaceAll("(?is)<(script|style)[^>]*>.*?</\\1>", " ")
                .replaceAll("(?s)<[^>]*>", "")
                .replace("&nbsp;", " ").replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&")
                .replaceAll("\\s+", " ").trim();
        return text.length() > 200 ? text.substring(0, 200) : text;
    }

    private static ResponseStatusException unavailable() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "접근할 수 없는 링크입니다.");
    }
}
