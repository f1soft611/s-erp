package egovframework.let.groupware.community.workspace.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.domain.model.CommonFileVO;
import egovframework.com.common.service.CommonFileService;
import egovframework.com.common.service.RichTextDocumentSanitizer;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceFieldVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceSheetSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;

/** 표 보기의 일괄 저장: 다른 방 차단, 제목은 작성자만, 본문 유지, 동시 수정, 삭제 권한. */
class WorkspaceSheetTest {

    private final WorkspaceDAO dao = mock(WorkspaceDAO.class);
    private final WorkspaceAccessService access = mock(WorkspaceAccessService.class);
    private final CommonFileService files = mock(CommonFileService.class);
    private final WorkspacePostServiceImpl service = new WorkspacePostServiceImpl(dao, access, files,
            new RichTextDocumentSanitizer(), null, mock(GroupwareDocumentNoGenerator.class));
    private final LoginVO user = new LoginVO();

    @BeforeEach
    void setUp() throws Exception {
        user.setTenantId(1L);
        user.setId("login1");
        WorkspaceUserVO me = new WorkspaceUserVO();
        me.setUserId(7L);
        when(access.requireMenuPermission(user)).thenReturn(new MenuPermissionVO(true, true, true, true));
        when(access.requireUser(user)).thenReturn(me);
        when(access.requireRoomLevel(any(), any(), anyLong(), anyInt(), anyString())).thenReturn(2);
        when(files.listFiles(anyLong(), anyString(), anyLong())).thenReturn(Collections.<CommonFileVO>emptyList());
        when(dao.selectColumns(anyMap())).thenReturn(new ArrayList<>());
        when(dao.selectFields(anyMap())).thenAnswer(call -> {
            WorkspaceFieldVO field = new WorkspaceFieldVO();
            field.setFieldId(1L);
            field.setName("업체");
            field.setType("TEXT");
            return new ArrayList<>(Collections.singletonList(field));
        });
        when(dao.updatePost(anyMap())).thenReturn(1);
        when(dao.updatePostValues(anyMap())).thenReturn(1);
        stored("login1");
    }

    private void stored(String writer) throws Exception {
        when(dao.selectPostById(anyMap())).thenAnswer(call -> {
            WorkspacePostVO post = new WorkspacePostVO();
            post.setPostId(5L);
            post.setRoomId(10L);
            post.setTitle("원래 제목");
            post.setBody("<p>원래 본문</p>");
            post.setWriterId(writer);
            post.setUpdatedAt("2027-01-01T09:00:00.000001");
            post.setValuesJson("{\"f1\":\"가\"}");
            return post;
        });
    }

    private static WorkspaceSheetSaveRequestVO updating(String title, String value) {
        WorkspacePostSaveRequestVO row = new WorkspacePostSaveRequestVO();
        row.setPostId(5L);
        row.setTitle(title);
        row.setUpdatedAt("2027-01-01T09:00:00.000001");
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("f1", value);
        row.setValues(values);
        WorkspaceSheetSaveRequestVO request = new WorkspaceSheetSaveRequestVO();
        request.getUpdated().add(row);
        return request;
    }

    private ResponseStatusException failure(Long roomId, WorkspaceSheetSaveRequestVO request) {
        return assertThrows(ResponseStatusException.class, () -> service.saveSheet(user, roomId, request));
    }

    @Test
    @SuppressWarnings("unchecked")
    void theAuthorChangesTitleAndValuesButTheBodyStays() throws Exception {
        service.saveSheet(user, 10L, updating("새 제목", "나"));

        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(dao).updatePost(params.capture());
        assertThat(params.getValue()).containsEntry("title", "새 제목").containsEntry("body", "<p>원래 본문</p>");
        assertThat((String) params.getValue().get("valuesJson")).contains("\"f1\":\"나\"");
    }

    @Test
    void anotherWriterMayChangeValuesButNotTheTitle() throws Exception {
        stored("someone");
        assertThat(failure(10L, updating("새 제목", "나")).getReason()).contains("원래 제목", "제목은 작성자만");
        verify(dao, never()).updatePostValues(anyMap());

        service.saveSheet(user, 10L, updating("원래 제목", "나"));
        verify(dao).updatePostValues(anyMap());
    }

    @Test
    void aRowOfAnotherRoomIsNotFound() {
        assertThat(failure(99L, updating("원래 제목", "나")).getStatus().value()).isEqualTo(404);
    }

    @Test
    void aStaleRowIsRejectedAndNamed() throws Exception {
        when(dao.updatePost(anyMap())).thenReturn(0);
        ResponseStatusException error = failure(10L, updating("원래 제목", "나"));
        assertThat(error.getStatus().value()).isEqualTo(409);
        assertThat(error.getReason()).contains("원래 제목");
    }

    @Test
    void anotherWriterCannotDelete() throws Exception {
        stored("someone");
        WorkspacePostSaveRequestVO row = new WorkspacePostSaveRequestVO();
        row.setPostId(5L);
        row.setUpdatedAt("2027-01-01T09:00:00.000001");
        WorkspaceSheetSaveRequestVO request = new WorkspaceSheetSaveRequestVO();
        request.getDeleted().add(row);

        assertThat(failure(10L, request).getStatus().value()).isEqualTo(403);
        verify(dao, never()).softDeletePost(anyMap());
    }

    @Test
    @SuppressWarnings("unchecked")
    void theSheetSearchTurnsFieldAndStatusConditionsIntoQueryParameters() throws Exception {
        service.listSheet(user, 10L, 2, "50%", "2026-12-01", "2026-12-31",
                "[{&quot;columnId&quot;:1,&quot;value&quot;:&quot;대한&quot;}]", "3,4");

        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectSheetRows(params.capture());
        assertThat(params.getValue()).containsEntry("keyword", "50\\%").containsEntry("offset", 100);
        assertThat((java.util.List<Object>) params.getValue().get("statusIds")).containsExactly(3L, 4L);
        assertThat(params.getValue().get("filters").toString()).contains("key=f1", "value=대한");
    }

    @Test
    void aConditionOnAFieldTheRoomDoesNotHaveIsRejected() {
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.listSheet(user, 10L, 1, null, null, null, "[{\"columnId\":9,\"value\":\"x\"}]", null));
        assertThat(error.getStatus().value()).isEqualTo(400);
    }

    @Test
    void excelRowsAreCheckedTogetherAndNothingIsSavedWhenOneIsWrong() throws Exception {
        egovframework.let.groupware.community.works.domain.model.WorksImportRowVO blank =
                new egovframework.let.groupware.community.works.domain.model.WorksImportRowVO();
        blank.setRowNumber(3);
        blank.getValues().put("업체", "대한");
        WorksDAO works = mock(WorksDAO.class);
        WorkspacePostServiceImpl importing = new WorkspacePostServiceImpl(dao, access, files,
                new RichTextDocumentSanitizer(), null, mock(GroupwareDocumentNoGenerator.class), null,
                new WorkspaceFieldSupport(dao, works));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> importing.importSheet(user, 10L, Collections.singletonList(blank)));

        assertThat(error.getReason()).contains("3행", "제목");
        verify(dao, never()).insertPost(anyMap());
    }

    @Test
    void moreThanFiveHundredRowsAreRejected() {
        WorkspaceSheetSaveRequestVO request = new WorkspaceSheetSaveRequestVO();
        for (int i = 0; i < 501; i++) {
            request.getCreated().add(new WorkspacePostSaveRequestVO());
        }
        assertThat(failure(10L, request).getReason()).contains("500");
    }
}
