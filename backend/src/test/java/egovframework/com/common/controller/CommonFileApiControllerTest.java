package egovframework.com.common.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.domain.model.CommonFileVO;
import egovframework.com.common.service.CommentOwnerAccessService;
import egovframework.com.common.service.CommentOwnerRef;
import egovframework.com.common.service.CommonFileService;

class CommonFileApiControllerTest {

    @Test
    void genericFileEndpointsRejectApprovalOwnerType() {
        CommonFileApiController controller = new CommonFileApiController(null, null);
        LoginVO user = new LoginVO();
        user.setTenantId(1L);

        assertForbidden(() -> controller.listFiles("APPROVAL", 10L, user));
        assertForbidden(() -> controller.uploadFile(
            "APPROVAL",
            10L,
            null,
            new MockMultipartFile("file", "draft.txt", "text/plain", "body".getBytes()),
            user));
        assertForbidden(() -> controller.deleteFile(20L, "APPROVAL", 10L, user));
        assertForbidden(() -> controller.downloadFile(
            20L, "APPROVAL", 10L, user, new MockHttpServletResponse()));
        assertForbidden(() -> controller.listFiles("APPROVAL_COMMENT", 20L, user));
        assertForbidden(() -> controller.uploadFile(
            "APPROVAL_COMMENT",
            20L,
            null,
            new MockMultipartFile("file", "comment.txt", "text/plain", "body".getBytes()),
            user));
        assertForbidden(() -> controller.deleteFile(21L, "APPROVAL_COMMENT", 20L, user));
        assertForbidden(() -> controller.downloadFile(
            21L, "APPROVAL_COMMENT", 20L, user, new MockHttpServletResponse()));
    }

    @Test
    void genericFileEndpointsRejectWorkspaceOwnerTypes() {
        CommonFileApiController controller = new CommonFileApiController(null, null);
        LoginVO user = new LoginVO();
        user.setTenantId(1L);

        for (String ownerType : new String[] {"WORKSPACE", "WORKSPACE_COMMENT", "workspace", "DIRECT_MESSAGE"}) {
            assertForbidden(() -> controller.listFiles(ownerType, 10L, user));
            assertForbidden(() -> controller.uploadFile(ownerType, 10L, null,
                new MockMultipartFile("file", "a.txt", "text/plain", "body".getBytes()), user));
            assertForbidden(() -> controller.deleteFile(20L, ownerType, 10L, user));
            assertForbidden(() -> controller.downloadFile(20L, ownerType, 10L, user, new MockHttpServletResponse()));
        }
    }

    private static final String[] SALES_TYPES = {"QUOTATION", "ORDER", "DELIVERY_PLAN", "DELIVERY", "STATEMENT"};

    private LoginVO tenantUser() {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setId("u1");
        return user;
    }

    private MockMultipartFile sampleFile() {
        return new MockMultipartFile("file", "a.txt", "text/plain", "body".getBytes());
    }

    @Test
    void salesCommentFileEndpointsRequireOwningDocumentAccess() throws Exception {
        for (String type : SALES_TYPES) {
            String ownerType = "SALES_" + type + "_COMMENT";
            CommonFileService files = mock(CommonFileService.class);
            CommentOwnerAccessService access = mock(CommentOwnerAccessService.class);
            when(access.resolveCommentOwner(1L, 7L)).thenReturn(new CommentOwnerRef("SALES_" + type, 99L, "USER"));
            doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN, "no"))
                .when(access).requireAccess(any(LoginVO.class), eq("SALES_" + type), eq(99L));
            CommonFileApiController controller =
                new CommonFileApiController(mock(ResultVoHelper.class), files, access);
            LoginVO user = tenantUser();

            assertForbidden(() -> controller.listFiles(ownerType, 7L, user));
            assertForbidden(() -> controller.uploadFile(ownerType, 7L, null, sampleFile(), user));
            assertForbidden(() -> controller.deleteFile(20L, ownerType, 7L, user));
            assertForbidden(() -> controller.downloadFile(20L, ownerType, 7L, user, new MockHttpServletResponse()));
            verify(files, never()).listFiles(anyLong(), anyString(), anyLong());
            verify(files, never()).uploadFile(any(), any(), any(), any(), any());
            verify(files, never()).deleteFile(any(), any(), any(), any());
            verify(files, never()).downloadFile(any(), any(), any(), any(), any());
        }
    }

    @Test
    void salesCommentFileEndpointsAllowWhenAccessGranted() throws Exception {
        CommonFileService files = mock(CommonFileService.class);
        CommentOwnerAccessService access = mock(CommentOwnerAccessService.class);
        when(access.resolveCommentOwner(1L, 7L)).thenReturn(new CommentOwnerRef("SALES_ORDER", 99L, "USER"));
        CommonFileApiController controller =
            new CommonFileApiController(mock(ResultVoHelper.class), files, access);
        LoginVO user = tenantUser();

        controller.listFiles("sales_order_comment", 7L, user);

        verify(access).requireAccess(user, "SALES_ORDER", 99L);
        verify(files).listFiles(1L, "sales_order_comment", 7L);
    }

    @Test
    void salesCommentFileRejectsMissingMismatchedOrSystemComment() throws Exception {
        CommonFileService files = mock(CommonFileService.class);
        CommentOwnerAccessService access = mock(CommentOwnerAccessService.class);
        when(access.resolveCommentOwner(1L, 404L))
            .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "none"));
        when(access.resolveCommentOwner(1L, 8L)).thenReturn(new CommentOwnerRef("SALES_ORDER", 99L, "USER"));
        when(access.resolveCommentOwner(1L, 9L)).thenReturn(new CommentOwnerRef("SALES_ORDER", 99L, "SYSTEM"));
        CommonFileApiController controller =
            new CommonFileApiController(mock(ResultVoHelper.class), files, access);
        LoginVO user = tenantUser();

        assertStatus(HttpStatus.NOT_FOUND, () -> controller.listFiles("SALES_ORDER_COMMENT", 404L, user));
        assertStatus(HttpStatus.NOT_FOUND, () -> controller.listFiles("SALES_QUOTATION_COMMENT", 8L, user));
        assertStatus(HttpStatus.FORBIDDEN,
            () -> controller.uploadFile("SALES_ORDER_COMMENT", 9L, null, sampleFile(), user));
        verify(files, never()).uploadFile(any(), any(), any(), any(), any());
    }

    @Test
    void deleteWithoutOwnerChecksStoredSalesCommentOwner() throws Exception {
        CommonFileService files = mock(CommonFileService.class);
        CommentOwnerAccessService access = mock(CommentOwnerAccessService.class);
        CommonFileVO stored = new CommonFileVO();
        stored.setOwnerType("SALES_ORDER_COMMENT");
        stored.setOwnerId(7L);
        when(files.findFile(1L, 20L)).thenReturn(stored);
        when(access.resolveCommentOwner(1L, 7L)).thenReturn(new CommentOwnerRef("SALES_ORDER", 99L, "USER"));
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN, "no"))
            .when(access).requireAccess(any(LoginVO.class), eq("SALES_ORDER"), eq(99L));
        CommonFileApiController controller =
            new CommonFileApiController(mock(ResultVoHelper.class), files, access);

        assertForbidden(() -> controller.deleteFile(20L, null, null, tenantUser()));
        assertForbidden(() -> controller.downloadFile(20L, null, null, tenantUser(), new MockHttpServletResponse()));
        verify(files, never()).deleteFile(anyLong(), anyLong());
        verify(files, never()).downloadFile(any(), any(), any());
    }

    @Test
    void noticeCommentAndOtherTypesKeepExistingBehavior() throws Exception {
        CommonFileService files = mock(CommonFileService.class);
        CommentOwnerAccessService access = mock(CommentOwnerAccessService.class);
        CommonFileVO stored = new CommonFileVO();
        stored.setOwnerType("NOTICE_COMMENT");
        stored.setOwnerId(5L);
        when(files.findFile(1L, 30L)).thenReturn(stored);
        CommonFileApiController controller =
            new CommonFileApiController(mock(ResultVoHelper.class), files, access);
        LoginVO user = tenantUser();

        controller.listFiles("NOTICE_COMMENT", 5L, user);
        controller.deleteFile(30L, null, null, user);

        verify(files).listFiles(1L, "NOTICE_COMMENT", 5L);
        verify(files).deleteFile(1L, 30L);
        verify(access, never()).resolveCommentOwner(anyLong(), anyLong());
        verify(access, never()).requireAccess(any(), anyString(), anyLong());
    }

    @Test
    void salesCommentAttachmentDeleteAllowedOnlyForAuthor() throws Exception {
        CommonFileService files = mock(CommonFileService.class);
        CommentOwnerAccessService access = mock(CommentOwnerAccessService.class);
        CommonFileVO stored = new CommonFileVO();
        stored.setOwnerType("SALES_ORDER_COMMENT");
        stored.setOwnerId(7L);
        when(files.findFile(1L, 20L)).thenReturn(stored);
        when(access.resolveCommentOwner(1L, 7L))
            .thenReturn(new CommentOwnerRef("SALES_ORDER", 99L, "USER", "u1"));
        CommonFileApiController controller =
            new CommonFileApiController(mock(ResultVoHelper.class), files, access);
        LoginVO author = tenantUser();
        LoginVO other = tenantUser();
        other.setId("u2");

        controller.deleteFile(20L, "SALES_ORDER_COMMENT", 7L, author);
        controller.deleteFile(20L, null, null, author);
        verify(files).deleteFile(1L, "SALES_ORDER_COMMENT", 7L, 20L);
        verify(files).deleteFile(1L, 20L);

        assertForbidden(() -> controller.deleteFile(20L, "SALES_ORDER_COMMENT", 7L, other));
        assertForbidden(() -> controller.deleteFile(20L, null, null, other));
        verify(files, org.mockito.Mockito.times(1)).deleteFile(1L, "SALES_ORDER_COMMENT", 7L, 20L);
        verify(files, org.mockito.Mockito.times(1)).deleteFile(1L, 20L);

        // 목록 조회는 작성자가 아니어도 문서 READ 권한만 있으면 허용
        controller.listFiles("SALES_ORDER_COMMENT", 7L, other);
        verify(files).listFiles(1L, "SALES_ORDER_COMMENT", 7L);
    }

    @Test
    void salesCommentAttachmentDeleteRejectsWhenWriterUnknown() throws Exception {
        CommonFileService files = mock(CommonFileService.class);
        CommentOwnerAccessService access = mock(CommentOwnerAccessService.class);
        when(access.resolveCommentOwner(1L, 7L))
            .thenReturn(new CommentOwnerRef("SALES_ORDER", 99L, "USER"));
        CommonFileApiController controller =
            new CommonFileApiController(mock(ResultVoHelper.class), files, access);

        assertForbidden(() -> controller.deleteFile(20L, "SALES_ORDER_COMMENT", 7L, tenantUser()));
        verify(files, never()).deleteFile(any(), any(), any(), any());
    }

    private void assertStatus(HttpStatus status, org.assertj.core.api.ThrowableAssert.ThrowingCallable action) {
        assertThatThrownBy(action)
            .isInstanceOfSatisfying(ResponseStatusException.class,
                exception -> assertThat(exception.getStatus()).isEqualTo(status));
    }

    private void assertForbidden(org.assertj.core.api.ThrowableAssert.ThrowingCallable action) {
        assertThatThrownBy(action)
            .isInstanceOfSatisfying(ResponseStatusException.class,
                exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void 수주_첨부는_모든_작업에서_문서_가드를_거친다() throws Exception {
        CommonFileService files = mock(CommonFileService.class);
        egovframework.com.common.service.DocumentFileAccessService guard =
            mock(egovframework.com.common.service.DocumentFileAccessService.class);
        CommonFileVO stored = new CommonFileVO();
        stored.setOwnerType("SALES_ORDER");
        stored.setOwnerId(5L);
        when(files.findFile(1L, 20L)).thenReturn(stored);
        CommonFileApiController controller = new CommonFileApiController(
            mock(ResultVoHelper.class), files, mock(CommentOwnerAccessService.class), guard);
        LoginVO user = tenantUser();

        controller.listFiles("SALES_ORDER", 5L, user);
        controller.uploadFile("SALES_ORDER", 5L, null, sampleFile(), user);
        controller.deleteFile(20L, "SALES_ORDER", 5L, user);
        controller.deleteFile(20L, null, null, user);
        controller.downloadFile(20L, "SALES_ORDER", 5L, user, new MockHttpServletResponse());
        controller.downloadFile(20L, null, null, user, new MockHttpServletResponse());

        verify(guard, org.mockito.Mockito.times(3)).requireFileAccess(1L, "SALES_ORDER", 5L, true);
        verify(guard, org.mockito.Mockito.times(3)).requireFileAccess(1L, "SALES_ORDER", 5L, false);
    }

    @Test
    void 수주_가드가_거부하면_파일_서비스를_호출하지_않는다() throws Exception {
        CommonFileService files = mock(CommonFileService.class);
        egovframework.com.common.service.DocumentFileAccessService guard =
            mock(egovframework.com.common.service.DocumentFileAccessService.class);
        doThrow(new ResponseStatusException(HttpStatus.CONFLICT, "no"))
            .when(guard).requireFileAccess(1L, "SALES_ORDER", 5L, true);
        CommonFileApiController controller = new CommonFileApiController(
            mock(ResultVoHelper.class), files, mock(CommentOwnerAccessService.class), guard);
        LoginVO user = tenantUser();

        assertStatus(HttpStatus.CONFLICT, () -> controller.uploadFile("SALES_ORDER", 5L, null, sampleFile(), user));
        assertStatus(HttpStatus.CONFLICT, () -> controller.deleteFile(20L, "SALES_ORDER", 5L, user));
        verify(files, never()).uploadFile(any(), any(), any(), any(), any());
        verify(files, never()).deleteFile(any(), any(), any(), any());
    }

    @Test
    void 다른_소유_유형은_문서_가드를_호출해도_기존_동작을_유지한다() throws Exception {
        CommonFileService files = mock(CommonFileService.class);
        egovframework.com.common.service.DocumentFileAccessService guard =
            mock(egovframework.com.common.service.DocumentFileAccessService.class);
        CommonFileApiController controller = new CommonFileApiController(
            mock(ResultVoHelper.class), files, mock(CommentOwnerAccessService.class), guard);

        controller.listFiles("NOTICE", 5L, tenantUser());

        verify(files).listFiles(1L, "NOTICE", 5L);
        verify(guard, never()).requireFileAccess(any(), eq("SALES_ORDER"), any(), org.mockito.ArgumentMatchers.anyBoolean());
    }
}
