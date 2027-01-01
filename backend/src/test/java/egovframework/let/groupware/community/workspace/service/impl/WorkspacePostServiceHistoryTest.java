package egovframework.let.groupware.community.workspace.service.impl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.domain.model.CommonFileVO;
import egovframework.com.common.service.CommonFileService;
import egovframework.com.common.service.RichTextDocumentSanitizer;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.groupware.notification.service.NotificationService;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator.DocType;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;

class WorkspacePostServiceHistoryTest {
    private final WorkspaceDAO dao = mock(WorkspaceDAO.class);
    private final WorkspaceAccessService access = mock(WorkspaceAccessService.class);
    private final CommonFileService files = mock(CommonFileService.class);
    private final GroupwareDocumentNoGenerator docNos = mock(GroupwareDocumentNoGenerator.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private final WorkspacePostServiceImpl service = new WorkspacePostServiceImpl(dao, access, files,
            new RichTextDocumentSanitizer(), mock(NotificationService.class), docNos, history);
    private final LoginVO user = new LoginVO();
    private final WorkspaceUserVO me = new WorkspaceUserVO();

    private static WorkspacePostVO post(String title, Long columnId) {
        WorkspacePostVO vo = new WorkspacePostVO();
        vo.setPostId(5L);
        vo.setRoomId(10L);
        vo.setTitle(title);
        vo.setColumnId(columnId);
        vo.setWriterId("login1");
        vo.setDocNo("WS-20261214-0001");
        return vo;
    }

    private static WorkspaceColumnVO column(Long id) {
        WorkspaceColumnVO column = new WorkspaceColumnVO();
        column.setColumnId(id);
        column.setName("상태" + id);
        return column;
    }

    private static WorkspacePostSaveRequestVO request() {
        WorkspacePostSaveRequestVO request = new WorkspacePostSaveRequestVO();
        request.setTitle("제목");
        request.setBody("<p>본문</p>");
        request.setColumnId(101L);
        return request;
    }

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
        when(dao.selectColumns(anyMap())).thenReturn(Arrays.asList(column(100L), column(101L)));
        when(files.listFiles(anyLong(), anyString(), anyLong())).thenReturn(Collections.<CommonFileVO>emptyList());
    }

    @Test
    void createRecordsTheNewPostWithItsDocumentNumber() throws Exception {
        WorkspacePostVO stored = post("제목", 100L);
        when(docNos.issue(DocType.WORKSPACE, 1L)).thenReturn("WS-20261214-0001");
        when(dao.insertPost(anyMap())).thenReturn(5L);
        when(dao.selectPostById(anyMap())).thenReturn(stored);

        service.createPost(user, 10L, request());

        verify(history).recordCreate(eq(ChangeDoc.WORKSPACE_POST), eq(1L), eq("login1"), eq(5L),
                eq("WS-20261214-0001"), any(WorkspacePostVO.class));
    }

    @Test
    void updateRecordsBeforeAndAfter() throws Exception {
        WorkspacePostVO before = post("이전", 100L);
        WorkspacePostVO after = post("이후", 101L);
        when(dao.selectPostById(anyMap())).thenReturn(before, after);

        service.updatePost(user, 5L, request());

        verify(history).recordUpdate(eq(ChangeDoc.WORKSPACE_POST), eq(1L), eq("login1"), eq(5L),
                eq("WS-20261214-0001"), eq(before), any(WorkspacePostVO.class));
    }

    @Test
    void movingACardIsRecordedAsAnUpdate() throws Exception {
        WorkspacePostVO before = post("제목", 100L);
        WorkspacePostVO after = post("제목", 101L);
        when(dao.selectPostById(anyMap())).thenReturn(before, after);

        service.movePost(user, 5L, 101L);

        verify(history).recordUpdate(eq(ChangeDoc.WORKSPACE_POST), eq(1L), eq("login1"), eq(5L),
                eq("WS-20261214-0001"), eq(before), eq(after));
        // 컬럼 ID는 이력 화면에서 숨기므로 상태 이름이 스냅샷에 있어야 이동이 보인다.
        assertEquals("상태100", before.getColumnName());
        assertEquals("상태101", after.getColumnName());
    }
}
