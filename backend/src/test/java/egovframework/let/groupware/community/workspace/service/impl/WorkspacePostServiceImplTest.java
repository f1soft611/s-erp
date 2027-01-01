package egovframework.let.groupware.community.workspace.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.domain.model.CommonFileVO;
import egovframework.com.common.service.CommonFileService;
import egovframework.com.common.service.RichTextDocumentSanitizer;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentLocationVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator.DocType;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;

class WorkspacePostServiceImplTest {

    private final WorkspaceDAO dao = mock(WorkspaceDAO.class);
    private final WorkspaceAccessService access = mock(WorkspaceAccessService.class);
    private final CommonFileService files = mock(CommonFileService.class);
    private final egovframework.let.groupware.notification.service.NotificationService notifications =
            mock(egovframework.let.groupware.notification.service.NotificationService.class);
    private final GroupwareDocumentNoGenerator docNos = mock(GroupwareDocumentNoGenerator.class);
    private final WorkspacePostServiceImpl service =
            new WorkspacePostServiceImpl(dao, access, files, new RichTextDocumentSanitizer(), notifications, docNos);
    private final LoginVO user = new LoginVO();
    private final WorkspaceUserVO me = new WorkspaceUserVO();

    @BeforeEach
    void setUp() throws Exception {
        when(dao.updatePost(anyMap())).thenReturn(1);
        user.setTenantId(1L);
        user.setId("login1");
        user.setName("사용자");
        me.setUserId(7L);
        when(access.requireMenuPermission(user)).thenReturn(new MenuPermissionVO(true, true, true, true));
        when(access.requireUser(user)).thenReturn(me);
        when(access.requireRoomLevel(any(), any(), anyLong(), anyInt(), anyString())).thenReturn(2);
        when(dao.selectPostById(anyMap())).thenReturn(post(5L, "login1", 100L));
        when(dao.selectColumns(anyMap())).thenReturn(Arrays.asList(column(100L), column(101L)));
        when(dao.insertPost(anyMap())).thenReturn(5L);
        when(docNos.issue(DocType.WORKSPACE, 1L)).thenReturn("WS-20261214-0001");
        when(dao.insertComment(anyMap())).thenReturn(50L);
        when(dao.selectCommentById(anyMap())).thenReturn(comment(50L, 5L, "login1", false));
        when(files.listFiles(anyLong(), anyString(), anyLong())).thenReturn(Collections.<CommonFileVO>emptyList());
    }

    @Test
    void getPostAssemblesCommentsRepliesAndFilesForOnePost() throws Exception {
        WorkspaceCommentVO parent = comment(50L, 5L, "login1", false);
        WorkspaceCommentVO reply = comment(51L, 5L, "login2", false);
        reply.setParentCommentId(50L);
        when(dao.selectComments(anyMap())).thenReturn(new ArrayList<>(Arrays.asList(parent, reply)));
        when(files.listFilesByOwnerIds(anyLong(), anyString(), anyList()))
                .thenReturn(new HashMap<Long, List<CommonFileVO>>());

        WorkspacePostVO found = service.getPost(user, 5L);

        assertThat(found.getPostId()).isEqualTo(5L);
        assertThat(found.getComments()).hasSize(1);
        assertThat(found.getComments().get(0).getReplies()).hasSize(1);
        verify(access).requireRoomLevel(eq(user), eq(me), eq(10L), eq(WorkspaceAccessService.LEVEL_READ), anyString());
    }

    @Test
    void getPostIsNotFoundWhenMissingOrRoomIsHidden() throws Exception {
        when(dao.selectPostById(anyMap())).thenReturn(null);
        assertThat(thrown(() -> service.getPost(user, 5L)).getStatus()).isEqualTo(HttpStatus.NOT_FOUND);

        when(dao.selectPostById(anyMap())).thenReturn(post(5L, "login1", 100L));
        when(access.requireRoomLevel(any(), any(), anyLong(), anyInt(), anyString()))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "방을 찾을 수 없습니다."));
        assertThat(thrown(() -> service.getPost(user, 5L)).getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void locateCommentReturnsRoomAndPostForReadableRoom() throws Exception {
        WorkspaceCommentLocationVO location = new WorkspaceCommentLocationVO();
        location.setRoomId(10L);
        location.setPostId(5L);
        when(dao.selectCommentLocation(anyMap())).thenReturn(location);

        WorkspaceCommentLocationVO result = service.locateComment(user, 50L);

        assertThat(result.getRoomId()).isEqualTo(10L);
        assertThat(result.getPostId()).isEqualTo(5L);
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).selectCommentLocation(captor.capture());
        assertThat(captor.getValue()).containsEntry("tenantId", 1L).containsEntry("commentId", 50L);
    }

    @Test
    void locateCommentHidesMissingDeletedOrUnreadableComments() throws Exception {
        when(dao.selectCommentLocation(anyMap())).thenReturn(null);
        ResponseStatusException missing = thrown(() -> service.locateComment(user, 50L));
        assertThat(missing.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(missing.getReason()).isEqualTo("댓글을 찾을 수 없습니다.");

        WorkspaceCommentLocationVO location = new WorkspaceCommentLocationVO();
        location.setRoomId(10L);
        location.setPostId(5L);
        when(dao.selectCommentLocation(anyMap())).thenReturn(location);
        when(access.requireRoomLevel(any(), any(), anyLong(), anyInt(), anyString()))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "방을 찾을 수 없습니다."));
        ResponseStatusException hidden = thrown(() -> service.locateComment(user, 50L));
        assertThat(hidden.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(hidden.getReason()).isEqualTo("댓글을 찾을 수 없습니다.");
    }

    private WorkspacePostVO post(Long id, String writer, Long columnId) {
        WorkspacePostVO post = new WorkspacePostVO();
        post.setPostId(id);
        post.setRoomId(10L);
        post.setWriterId(writer);
        post.setColumnId(columnId);
        return post;
    }

    private WorkspaceColumnVO column(Long id) {
        WorkspaceColumnVO column = new WorkspaceColumnVO();
        column.setColumnId(id);
        return column;
    }

    private WorkspaceCommentVO comment(Long id, Long postId, String writer, boolean deleted) {
        WorkspaceCommentVO comment = new WorkspaceCommentVO();
        comment.setCommentId(id);
        comment.setPostId(postId);
        comment.setWriterId(writer);
        comment.setDeleted(deleted);
        return comment;
    }

    private WorkspacePostSaveRequestVO postRequest(String title, Long columnId) {
        WorkspacePostSaveRequestVO request = new WorkspacePostSaveRequestVO();
        request.setTitle(title);
        request.setBody("<p>본문</p>");
        request.setColumnId(columnId);
        return request;
    }

    private WorkspaceCommentSaveRequestVO commentRequest(String body) {
        WorkspaceCommentSaveRequestVO request = new WorkspaceCommentSaveRequestVO();
        request.setBody(body);
        return request;
    }

    private ResponseStatusException thrown(org.junit.jupiter.api.function.Executable executable) {
        return assertThrows(ResponseStatusException.class, executable);
    }

    @SuppressWarnings("unchecked")
    private ArgumentCaptor<Map<String, Object>> mapCaptor() {
        return ArgumentCaptor.forClass((Class<Map<String, Object>>) (Class<?>) Map.class);
    }

    @Test
    void createPostRequiresTitleAndFallsBackToFirstColumn() throws Exception {
        assertThat(thrown(() -> service.createPost(user, 10L, postRequest(" ", null))).getReason()).isEqualTo("제목을 입력하세요.");

        service.createPost(user, 10L, postRequest("제목", 999L));
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).insertPost(captor.capture());
        assertThat(captor.getValue()).containsEntry("columnId", 100L).containsEntry("title", "제목")
                .containsEntry("docNo", "WS-20261214-0001");
    }

    @Test
    void createPostInRoomWithoutColumnsStoresNullColumn() throws Exception {
        when(dao.selectColumns(anyMap())).thenReturn(Collections.<WorkspaceColumnVO>emptyList());
        service.createPost(user, 10L, postRequest("제목", 100L));
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).insertPost(captor.capture());
        assertThat(captor.getValue()).containsEntry("columnId", null);
    }

    @Test
    void writeRequiresOnlyRoomWriteNotMenuUpdate() throws Exception {
        when(access.requireMenuPermission(user)).thenReturn(new MenuPermissionVO(true, false, false, false));
        service.createPost(user, 10L, postRequest("t", null));
        verify(dao).insertPost(anyMap());

        when(access.requireRoomLevel(any(), any(), anyLong(), anyInt(), anyString()))
                .thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN, "저장 권한이 없습니다."));
        assertThat(thrown(() -> service.createPost(user, 10L, postRequest("t", null))).getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
    }


    private WorkspaceCommentSaveRequestVO mentionRequest(String body, boolean all, Long... ids) {
        WorkspaceCommentSaveRequestVO request = new WorkspaceCommentSaveRequestVO();
        request.setBody(body);
        request.setMentionAll(all);
        request.setMentionedUserIds(Arrays.asList(ids));
        return request;
    }

    @Test
    void mentionCreatesNotificationsOnlyForRoomAudienceExcludingSelf() throws Exception {
        when(dao.selectRoomAudienceUserIds(anyMap())).thenReturn(Arrays.asList(7L, 8L, 9L));
        service.addComment(user, 5L, mentionRequest("<p>@홍길동 확인</p>", false, 8L, 7L));
        verify(notifications).createEvent(eq(1L), eq(8L), eq("WORKSPACE_COMMENT_MENTION"), eq("WORKSPACE_COMMENT"),
                eq(50L), anyString(), eq("@홍길동 확인"));
        verify(notifications, never()).createEvent(anyLong(), eq(7L), anyString(), anyString(), anyLong(), anyString(), anyString());
    }

    @Test
    void mentionAllNotifiesWholeAudienceExceptSelf() throws Exception {
        when(dao.selectRoomAudienceUserIds(anyMap())).thenReturn(Arrays.asList(7L, 8L, 9L));
        service.addComment(user, 5L, mentionRequest("<p>모두</p>", true));
        verify(notifications).createEvent(eq(1L), eq(8L), anyString(), anyString(), anyLong(), anyString(), anyString());
        verify(notifications).createEvent(eq(1L), eq(9L), anyString(), anyString(), anyLong(), anyString(), anyString());
        verify(notifications, never()).createEvent(anyLong(), eq(7L), anyString(), anyString(), anyLong(), anyString(), anyString());
    }

    @Test
    void mentioningUserOutsideRoomIsRejectedBeforeSaving() throws Exception {
        when(dao.selectRoomAudienceUserIds(anyMap())).thenReturn(Arrays.asList(7L, 8L));
        ResponseStatusException e = thrown(() -> service.addComment(user, 5L, mentionRequest("<p>x</p>", false, 99L)));
        assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        verify(dao, never()).insertComment(anyMap());
        verify(notifications, never()).createEvent(anyLong(), anyLong(), anyString(), anyString(), anyLong(), anyString(), anyString());
    }

    @Test
    void commentWithoutMentionDoesNotQueryAudienceOrNotify() throws Exception {
        service.addComment(user, 5L, mentionRequest("<p>x</p>", false));
        verify(dao, never()).selectRoomAudienceUserIds(anyMap());
        verify(notifications, never()).createEvent(anyLong(), anyLong(), anyString(), anyString(), anyLong(), anyString(), anyString());
    }

    @Test
    void mentionUserListExcludesSelf() throws Exception {
        when(dao.selectRoomAudienceUserIds(anyMap())).thenReturn(Arrays.asList(7L, 8L, 9L));
        assertThat(service.listMentionUserIds(user, 10L)).containsExactly(8L, 9L);
    }
    @Test
    void onlyAuthorCanUpdatePostAndInvalidColumnKeepsExisting() throws Exception {
        when(dao.selectPostById(anyMap())).thenReturn(post(5L, "other", 100L));
        assertThat(thrown(() -> service.updatePost(user, 5L, postRequest("t", 100L))).getStatus()).isEqualTo(HttpStatus.FORBIDDEN);

        when(dao.selectPostById(anyMap())).thenReturn(post(5L, "login1", 101L));
        service.updatePost(user, 5L, postRequest("t", 999L));
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).updatePost(captor.capture());
        assertThat(captor.getValue()).containsEntry("columnId", 101L);
    }

    @Test
    void movePostRejectsColumnOfAnotherRoom() throws Exception {
        ResponseStatusException e = thrown(() -> service.movePost(user, 5L, 555L));
        assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(e.getReason()).isEqualTo("이동할 수 없는 컬럼입니다.");
        service.movePost(user, 5L, 101L);
        verify(dao).updatePostColumn(anyMap());
    }

    @Test
    void missingPostIsNotFound() throws Exception {
        when(dao.selectPostById(anyMap())).thenReturn(null);
        assertThat(thrown(() -> service.movePost(user, 5L, 100L)).getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(thrown(() -> service.addComment(user, 5L, commentRequest("a"))).getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void commentNeedsBodyOrAttachmentFlagAndParentMustExist() throws Exception {
        ResponseStatusException blank = thrown(() -> service.addComment(user, 5L, commentRequest("<p> </p>")));
        assertThat(blank.getReason()).isEqualTo("댓글 내용을 입력하세요.");

        WorkspaceCommentSaveRequestVO withFiles = commentRequest("");
        withFiles.setHasAttachments(true);
        assertThat(service.addComment(user, 5L, withFiles)).isNotNull();

        when(dao.selectCommentById(anyMap())).thenReturn(null);
        WorkspaceCommentSaveRequestVO reply = commentRequest("<p>답글</p>");
        reply.setParentCommentId(77L);
        assertThat(thrown(() -> service.addComment(user, 5L, reply)).getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void editingACommentNotifiesMentionedUsers() throws Exception {
        when(dao.selectCommentById(anyMap())).thenReturn(comment(50L, 5L, "login1", false));
        when(dao.selectRoomAudienceUserIds(anyMap())).thenReturn(Arrays.asList(7L, 8L));

        service.updateComment(user, 5L, 50L, mentionRequest("<p>@홍길동 확인</p>", false, 8L));

        verify(notifications).createEvent(eq(1L), eq(8L), eq("WORKSPACE_COMMENT_MENTION"), eq("WORKSPACE_COMMENT"),
                eq(50L), anyString(), eq("@홍길동 확인"));
    }

    @Test
    void commentUpdateIsOwnerOnlyAndSkipsDeleted() throws Exception {
        when(dao.selectCommentById(anyMap())).thenReturn(comment(50L, 5L, "other", false));
        assertThat(thrown(() -> service.updateComment(user, 5L, 50L, commentRequest("<p>x</p>"))).getStatus())
                .isEqualTo(HttpStatus.FORBIDDEN);

        when(dao.selectCommentById(anyMap())).thenReturn(comment(50L, 5L, "login1", true));
        assertThat(thrown(() -> service.updateComment(user, 5L, 50L, commentRequest("<p>x</p>"))).getStatus())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void commentDeleteAllowsOwnWriteOrAdminButNotOtherWriteUser() throws Exception {
        when(dao.selectCommentById(anyMap())).thenReturn(comment(50L, 5L, "other", false));
        assertThat(thrown(() -> service.deleteComment(user, 5L, 50L)).getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
        verify(dao, never()).softDeleteComment(anyMap());

        when(access.requireRoomLevel(any(), any(), anyLong(), anyInt(), anyString())).thenReturn(3);
        service.deleteComment(user, 5L, 50L);
        verify(dao).softDeleteComment(anyMap());
    }

    @Test
    void postAttachmentUploadIsAuthorOnlyAndUsesWorkspaceOwnerType() throws Exception {
        MultipartFile file = new MockMultipartFile("files", "a.txt", "text/plain", "x".getBytes());
        CommonFileVO saved = new CommonFileVO();
        saved.setFileId(9L);
        saved.setFileName("a.txt");
        when(files.uploadFile(eq(1L), eq("WORKSPACE"), eq(5L), any(MultipartFile.class), eq("login1"))).thenReturn(saved);

        assertThat(service.uploadAttachments(user, 5L, null, Collections.singletonList(file)).get(0).getDownloadUrl())
                .isEqualTo("/api/v1/groupware/workspace/posts/5/attachments/9/download");

        when(dao.selectPostById(anyMap())).thenReturn(post(5L, "other", 100L));
        assertThat(thrown(() -> service.uploadAttachments(user, 5L, null, Collections.singletonList(file))).getStatus())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void commentAttachmentsUseWorkspaceCommentOwnerAndCommentWriter() throws Exception {
        MultipartFile file = new MockMultipartFile("files", "a.txt", "text/plain", "x".getBytes());
        CommonFileVO saved = new CommonFileVO();
        saved.setFileId(9L);
        when(files.uploadFile(eq(1L), eq("WORKSPACE_COMMENT"), eq(50L), any(MultipartFile.class), anyString())).thenReturn(saved);

        assertThat(service.uploadAttachments(user, 5L, 50L, Collections.singletonList(file)).get(0).getDownloadUrl())
                .isEqualTo("/api/v1/groupware/workspace/posts/5/comments/50/attachments/9/download");
        service.deleteAttachment(user, 5L, 50L, 9L);
        verify(files).deleteFile(1L, "WORKSPACE_COMMENT", 50L, 9L);
    }

    @Test
    void downloadIsScopedToPostOwnerAndNeedsOnlyReadAccess() throws Exception {
        when(access.requireRoomLevel(any(), any(), anyLong(), eq(1), anyString())).thenReturn(1);
        org.springframework.mock.web.MockHttpServletResponse response = new org.springframework.mock.web.MockHttpServletResponse();
        service.downloadAttachment(user, 5L, null, 9L, response);
        verify(files).downloadFile(1L, "WORKSPACE", 5L, 9L, response);
    }

    @Test
    void listPostsBuildsReplyTreeAndBlanksDeletedComments() throws Exception {
        WorkspacePostVO post = post(5L, "login1", 100L);
        when(dao.selectPosts(anyMap())).thenReturn(new ArrayList<>(Collections.singletonList(post)));
        WorkspaceCommentVO root = comment(50L, 5L, "login1", false);
        WorkspaceCommentVO reply = comment(51L, 5L, "other", false);
        reply.setParentCommentId(50L);
        WorkspaceCommentVO gone = comment(52L, 5L, "other", true);
        when(dao.selectComments(anyMap())).thenReturn(Arrays.asList(root, reply, gone));
        CommonFileVO file = new CommonFileVO();
        file.setFileId(9L);
        file.setOwnerId(50L);
        Map<Long, List<CommonFileVO>> commentFiles = new HashMap<>();
        commentFiles.put(50L, Collections.singletonList(file));
        when(files.listFilesByOwnerIds(eq(1L), eq("WORKSPACE_COMMENT"), anyList())).thenReturn(commentFiles);
        when(files.listFilesByOwnerIds(eq(1L), eq("WORKSPACE"), anyList())).thenReturn(new HashMap<Long, List<CommonFileVO>>());

        List<WorkspacePostVO> posts = service.listPosts(user, 10L, null, null, null).getItems();
        assertThat(posts.get(0).getComments()).extracting(WorkspaceCommentVO::getCommentId).containsExactly(50L, 52L);
        assertThat(posts.get(0).getComments().get(0).getReplies()).hasSize(1);
        assertThat(posts.get(0).getComments().get(0).getAttachments()).hasSize(1);
        assertThat(posts.get(0).getComments().get(1).getAttachments()).isEmpty();
    }

    private List<WorkspacePostVO> posts(int count, long firstId) {
        List<WorkspacePostVO> list = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            WorkspacePostVO post = post(firstId - i, "login1", 100L);
            post.setCreatedAtCursor("2026-11-30 10:00:00.000" + String.format("%03d", i));
            list.add(post);
        }
        return list;
    }

    private Map<String, Object> lastSelectPostsParams() throws Exception {
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao, org.mockito.Mockito.atLeastOnce()).selectPosts(captor.capture());
        return captor.getValue();
    }

    @Test
    void listPostsDefaultsToTwentyAndReadsOneExtraRowToFindTheNextPage() throws Exception {
        when(dao.selectPosts(anyMap())).thenReturn(posts(21, 100L));
        when(dao.selectPostCount(anyMap())).thenReturn(45L);
        egovframework.let.groupware.community.workspace.domain.model.WorkspacePostPageVO page =
                service.listPosts(user, 10L, null, null, null);
        assertThat(lastSelectPostsParams()).containsEntry("limit", 21).containsEntry("roomId", 10L);
        assertThat(page.getItems()).hasSize(20);
        assertThat(page.getTotalCount()).isEqualTo(45L);
        assertThat(page.getNextCursor()).isNotNull();
        String decoded = new String(java.util.Base64.getUrlDecoder().decode(page.getNextCursor()), java.nio.charset.StandardCharsets.UTF_8);
        assertThat(decoded).isEqualTo("2026-11-30 10:00:00.000019|81");
    }

    @Test
    void lastPageHasNoNextCursorAndExactlyTwentyRowsIsTheLastPage() throws Exception {
        when(dao.selectPosts(anyMap())).thenReturn(posts(20, 100L));
        assertThat(service.listPosts(user, 10L, null, null, null).getNextCursor()).isNull();
        when(dao.selectPosts(anyMap())).thenReturn(posts(3, 100L));
        assertThat(service.listPosts(user, 10L, 20, null, null).getItems()).hasSize(3);
    }

    @Test
    void cursorIsPassedToTheQueryAsTimestampAndPostId() throws Exception {
        when(dao.selectPosts(anyMap())).thenReturn(new ArrayList<WorkspacePostVO>());
        String cursor = java.util.Base64.getUrlEncoder().withoutPadding()
                .encodeToString("2026-11-30 10:00:00.123456|81".getBytes(java.nio.charset.StandardCharsets.UTF_8));
        service.listPosts(user, 10L, 5, cursor, null);
        assertThat(lastSelectPostsParams()).containsEntry("limit", 6)
                .containsEntry("cursorCreatedAt", "2026-11-30 10:00:00.123456").containsEntry("cursorPostId", 81L);
    }

    @Test
    void invalidSizeCursorOrForeignColumnIsBadRequest() throws Exception {
        assertThat(thrown(() -> service.listPosts(user, 10L, 0, null, null)).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(thrown(() -> service.listPosts(user, 10L, 51, null, null)).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(thrown(() -> service.listPosts(user, 10L, 20, "not-a-cursor", null)).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(thrown(() -> service.listPosts(user, 10L, 20, null, 999L)).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        verify(dao, never()).selectPosts(anyMap());
    }

    @Test
    void columnFilterAppliesToQueryAndCountsAndColumnCountsAreOnlyOnTheFirstUnfilteredPage() throws Exception {
        when(dao.selectPosts(anyMap())).thenReturn(new ArrayList<WorkspacePostVO>());
        egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnCountVO count =
                new egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnCountVO();
        count.setColumnId(100L);
        count.setTotalCount(7L);
        when(dao.selectColumnPostCounts(anyMap())).thenReturn(new ArrayList<>(Collections.singletonList(count)));

        assertThat(service.listPosts(user, 10L, 20, null, null).getColumnCounts()).hasSize(1);
        assertThat(service.listPosts(user, 10L, 20, null, 100L).getColumnCounts()).isEmpty();
        assertThat(lastSelectPostsParams()).containsEntry("columnId", 100L);
        String cursor = java.util.Base64.getUrlEncoder().withoutPadding()
                .encodeToString("2026-11-30 10:00:00.123456|81".getBytes(java.nio.charset.StandardCharsets.UTF_8));
        assertThat(service.listPosts(user, 10L, 20, cursor, null).getColumnCounts()).isEmpty();
    }
}
