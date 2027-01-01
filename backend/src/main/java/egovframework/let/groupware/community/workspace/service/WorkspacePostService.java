package egovframework.let.groupware.community.workspace.service;

import java.util.List;

import javax.servlet.http.HttpServletResponse;

import org.springframework.web.multipart.MultipartFile;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceAttachmentVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentLocationVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostPageVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostVO;

/**
 * 협업방 글·댓글·첨부. 모든 메서드는 메뉴 권한과 방 권한을 서버에서 확인한다.
 * 첨부 소유 유형: 글 WORKSPACE(ownerId=postId), 댓글 WORKSPACE_COMMENT(ownerId=commentId).
 */
public interface WorkspacePostService {

    /** size 기본 20(최대 50), cursor는 이전 응답의 nextCursor, columnId가 있으면 그 컬럼 글만. */
    WorkspacePostPageVO listPosts(LoginVO user, Long roomId, Integer size, String cursor, Long columnId) throws Exception;

    /** 글 한 건(댓글·답글·첨부 포함). 없거나 방을 읽을 수 없으면 404. */
    WorkspacePostVO getPost(LoginVO user, Long postId) throws Exception;

    /** 알림에서 글 상세를 열기 위한 댓글 위치. 없음·삭제됨·방 읽기 불가는 모두 404. */
    WorkspaceCommentLocationVO locateComment(LoginVO user, Long commentId) throws Exception;

    WorkspacePostVO createPost(LoginVO user, Long roomId, WorkspacePostSaveRequestVO request) throws Exception;

    WorkspacePostVO updatePost(LoginVO user, Long postId, WorkspacePostSaveRequestVO request) throws Exception;

    /** 항목 값이 groupValue(빈 문자열은 미지정)인 글만. */
    WorkspacePostPageVO listPosts(LoginVO user, Long roomId, Integer size, String cursor, Long columnId,
            Long groupFieldId, String groupValue) throws Exception;

    List<egovframework.let.groupware.community.workspace.domain.model.WorkspaceFieldGroupVO> listFieldGroups(
            LoginVO user, Long roomId, Long fieldId) throws Exception;

    /** 항목 값만 바꾼다(칸반 칸 이동). */
    WorkspacePostVO updateValues(LoginVO user, Long postId,
            egovframework.let.groupware.community.workspace.domain.model.WorkspacePostSaveRequestVO request) throws Exception;

    /** 표 보기의 행(댓글·첨부 없음). 작성일 범위가 없으면 최근 한 달. */
    egovframework.let.groupware.community.workspace.domain.model.WorkspacePostPageVO listSheet(LoginVO user, Long roomId,
            int page, String keyword, String createdFrom, String createdTo,
            String filters, String statusIds) throws Exception;

    /** 한 행이라도 거절되면 전체를 저장하지 않는다. */
    void saveSheet(LoginVO user, Long roomId,
            egovframework.let.groupware.community.workspace.domain.model.WorkspaceSheetSaveRequestVO request) throws Exception;

    /** 엑셀 행을 새 글로 등록한다. 한 행이라도 틀리면 아무것도 등록하지 않는다. */
    int importSheet(LoginVO user, Long roomId,
            java.util.List<egovframework.let.groupware.community.works.domain.model.WorksImportRowVO> rows) throws Exception;

    /** 작성자 또는 방 관리자. 글은 숨김 처리한다. */
    void deletePost(LoginVO user, Long postId) throws Exception;

    WorkspacePostVO movePost(LoginVO user, Long postId, Long columnId) throws Exception;

    WorkspaceCommentVO addComment(LoginVO user, Long postId, WorkspaceCommentSaveRequestVO request) throws Exception;

    List<Long> listMentionUserIds(LoginVO user, Long roomId) throws Exception;

    WorkspaceCommentVO updateComment(LoginVO user, Long postId, Long commentId, WorkspaceCommentSaveRequestVO request) throws Exception;

    void deleteComment(LoginVO user, Long postId, Long commentId) throws Exception;

    /** commentId가 null이면 글 첨부, 있으면 그 댓글의 첨부. */
    List<WorkspaceAttachmentVO> uploadAttachments(LoginVO user, Long postId, Long commentId, List<MultipartFile> files) throws Exception;

    void deleteAttachment(LoginVO user, Long postId, Long commentId, Long fileId) throws Exception;

    void downloadAttachment(LoginVO user, Long postId, Long commentId, Long fileId, HttpServletResponse response) throws Exception;
}
