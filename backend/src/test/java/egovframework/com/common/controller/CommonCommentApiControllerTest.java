package egovframework.com.common.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.controller.CommonCommentApiController.CommonCommentCreateRequest;
import egovframework.com.common.controller.CommonCommentApiController.CommonCommentUpdateRequest;
import egovframework.com.common.domain.model.CommonCommentPageVO;
import egovframework.com.common.domain.model.CommonCommentSearchVO;
import egovframework.com.common.domain.model.CommonCommentVO;
import egovframework.com.common.domain.repository.CommonCommentDAO;
import egovframework.com.common.service.CommentOwnerAccessService;
import egovframework.com.common.service.CommentOwnerRef;
import egovframework.com.common.service.CommonCommentService;
import egovframework.com.common.service.impl.CommentOwnerAccessServiceImpl;
import egovframework.com.common.service.impl.CommonCommentServiceImpl;

class CommonCommentApiControllerTest {

    private ResultVoHelper helper;
    private CommonCommentService commentService;
    private CommentOwnerAccessService accessService;
    private CommonCommentApiController controller;
    private LoginVO user;

    @BeforeEach
    void setUp() {
        helper = mock(ResultVoHelper.class);
        commentService = mock(CommonCommentService.class);
        accessService = mock(CommentOwnerAccessService.class);
        controller = new CommonCommentApiController(helper, commentService, accessService);
        user = new LoginVO();
        user.setTenantId(1L);
        user.setId("login-code");
        user.setName("홍길동");
    }

    @Test
    void genericCommentEndpointsRejectProtectedOwnerTypes() {
        CommonCommentApiController real = new CommonCommentApiController(null, null,
            new CommentOwnerAccessServiceImpl(null, null, null));

        for (String ownerType : new String[] {"APPROVAL", "APPROVAL_COMMENT", "WORKSPACE", "WORKSPACE_COMMENT", "workspace"}) {
            CommonCommentSearchVO search = new CommonCommentSearchVO();
            search.setOwnerType(ownerType);
            search.setOwnerId(10L);
            assertStatus(() -> real.listComments(search, 3, null, null, user), HttpStatus.FORBIDDEN);

            CommonCommentCreateRequest request = new CommonCommentCreateRequest();
            request.setOwnerType(ownerType);
            request.setOwnerId(10L);
            request.setContent("본문");
            assertStatus(() -> real.createComment(request, user), HttpStatus.FORBIDDEN);
        }
    }

    @Test
    void list_and_create_callRequireAccess() throws Exception {
        when(commentService.listComments(anyLong(), anyString(), anyLong(), any(), any()))
            .thenReturn(new CommonCommentPageVO());
        CommonCommentSearchVO search = new CommonCommentSearchVO();
        search.setOwnerType("SALES_ORDER");
        search.setOwnerId(10L);
        controller.listComments(search, 3, null, null, user);
        verify(accessService).requireAccess(user, "SALES_ORDER", 10L);

        CommonCommentCreateRequest request = new CommonCommentCreateRequest();
        request.setOwnerType("SALES_ORDER");
        request.setOwnerId(11L);
        request.setContent("본문");
        controller.createComment(request, user);
        verify(accessService).requireAccess(user, "SALES_ORDER", 11L);
        verify(commentService).createComment(1L, "SALES_ORDER", 11L, "본문", "login-code", "홍길동", null);
    }

    @Test
    void list_passesRequestedLimitToService_notTheDefaultRecordCount() throws Exception {
        when(commentService.listComments(anyLong(), anyString(), anyLong(), any(), any()))
            .thenReturn(new CommonCommentPageVO());
        CommonCommentSearchVO search = new CommonCommentSearchVO();
        search.setOwnerType("SALES_ORDER");
        search.setOwnerId(10L);
        controller.listComments(search, 3, null, null, user);
        verify(commentService).listComments(1L, "SALES_ORDER", 10L, 3, null);

        CommonCommentSearchVO previous = new CommonCommentSearchVO();
        previous.setOwnerType("SALES_ORDER");
        previous.setOwnerId(10L);
        controller.listComments(previous, 3, 100, 8L, user);
        verify(commentService).listComments(1L, "SALES_ORDER", 10L, 100, 8L);
    }

    @Test
    void list_and_create_doNotReachServiceWhenAccessDenied() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN, "x"))
            .when(accessService).requireAccess(any(), anyString(), any());
        CommonCommentSearchVO search = new CommonCommentSearchVO();
        search.setOwnerType("SALES_ORDER");
        search.setOwnerId(10L);
        assertStatus(() -> controller.listComments(search, 3, null, null, user), HttpStatus.FORBIDDEN);
        CommonCommentCreateRequest request = new CommonCommentCreateRequest();
        request.setOwnerType("SALES_ORDER");
        request.setOwnerId(10L);
        request.setContent("본문");
        assertStatus(() -> controller.createComment(request, user), HttpStatus.FORBIDDEN);
        verifyNoInteractions(commentService);
    }

    @Test
    void update_and_delete_resolveOwnerAndRequireAccess() throws Exception {
        when(accessService.resolveCommentOwner(1L, 5L)).thenReturn(new CommentOwnerRef("SALES_ORDER", 10L, "USER"));
        CommonCommentUpdateRequest request = new CommonCommentUpdateRequest();
        request.setContent("수정");
        controller.updateComment(5L, request, user);
        verify(accessService).requireAccess(user, "SALES_ORDER", 10L);
        verify(commentService).updateComment(1L, 5L, "수정", "login-code", "홍길동");

        controller.deleteComment(5L, user);
        verify(accessService, times(2)).requireAccess(user, "SALES_ORDER", 10L);
        verify(commentService).deleteComment(1L, 5L, "login-code", "홍길동");
    }

    @Test
    void update_rejectsApprovalAndWorkspaceComments() throws Exception {
        CommonCommentUpdateRequest request = new CommonCommentUpdateRequest();
        request.setContent("수정");
        for (String type : new String[] {"APPROVAL", "APPROVAL_COMMENT", "WORKSPACE", "WORKSPACE_COMMENT"}) {
            CommonCommentApiController real = new CommonCommentApiController(helper, commentService,
                new CommentOwnerAccessServiceImpl(null, null, commentDaoReturning(type, "USER")));
            assertStatus(() -> real.updateComment(5L, request, user), HttpStatus.FORBIDDEN);
            assertStatus(() -> real.deleteComment(5L, user), HttpStatus.FORBIDDEN);
        }
        verifyNoInteractions(commentService);
    }

    @Test
    void update_and_delete_rejectSystemComments() throws Exception {
        when(accessService.resolveCommentOwner(1L, 5L)).thenReturn(new CommentOwnerRef("SALES_ORDER", 10L, "SYSTEM"));
        CommonCommentUpdateRequest request = new CommonCommentUpdateRequest();
        request.setContent("수정");
        assertStatus(() -> controller.updateComment(5L, request, user), HttpStatus.BAD_REQUEST);
        assertStatus(() -> controller.deleteComment(5L, user), HttpStatus.BAD_REQUEST);
        verifyNoInteractions(commentService);
    }

    @Test
    void create_rejectsReplyToSystemComment() throws Exception {
        CommonCommentApiController real = new CommonCommentApiController(helper,
            new CommonCommentServiceImpl(commentDaoReturning("SALES_ORDER", "SYSTEM")), accessService);
        CommonCommentCreateRequest request = new CommonCommentCreateRequest();
        request.setOwnerType("SALES_ORDER");
        request.setOwnerId(10L);
        request.setContent("답글");
        request.setParentCommentId(3L);
        assertStatus(() -> real.createComment(request, user), HttpStatus.BAD_REQUEST);
    }

    @Test
    void create_rejectsReplyToSystemComment_beforeInsert() throws Exception {
        CommonCommentDAO dao = commentDaoReturning("SALES_ORDER", "SYSTEM");
        CommonCommentApiController real = new CommonCommentApiController(helper,
            new CommonCommentServiceImpl(dao), accessService);
        CommonCommentCreateRequest request = new CommonCommentCreateRequest();
        request.setOwnerType("SALES_ORDER");
        request.setOwnerId(10L);
        request.setContent("답글");
        request.setParentCommentId(3L);
        assertStatus(() -> real.createComment(request, user), HttpStatus.BAD_REQUEST);
        verify(dao, never()).insertCommonComment(anyMap());
    }

    private CommonCommentDAO commentDaoReturning(String ownerType, String commentType) throws Exception {
        CommonCommentDAO dao = mock(CommonCommentDAO.class);
        CommonCommentVO vo = new CommonCommentVO();
        vo.setOwnerType(ownerType);
        vo.setOwnerId(10L);
        vo.setCommentType(commentType);
        when(dao.selectCommonCommentById(anyMap())).thenReturn(vo);
        return dao;
    }

    private void assertStatus(ThrowingCallable action, HttpStatus status) {
        assertThatThrownBy(action)
            .isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(status));
    }
}
