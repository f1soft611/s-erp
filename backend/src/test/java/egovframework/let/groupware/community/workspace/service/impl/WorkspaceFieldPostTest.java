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
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.domain.model.CommonFileVO;
import egovframework.com.common.service.CommonFileService;
import egovframework.com.common.service.RichTextDocumentSanitizer;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceFieldVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;

/** 항목이 있는 방의 글: 값 검증, 작성자 아닌 등록 권한자의 수정 범위, 동시 수정, 삭제. */
class WorkspaceFieldPostTest {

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
        when(dao.selectFields(anyMap())).thenAnswer(call -> new ArrayList<>(Arrays.asList(
                field(1L, "업체", "TEXT", true), field(2L, "수량", "NUMBER", false))));
        when(dao.insertPost(anyMap())).thenReturn(5L);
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
            post.setValuesJson("{\"f1\":\"가\",\"f2\":3}");
            return post;
        });
    }

    private static WorkspaceFieldVO field(Long id, String name, String type, boolean required) {
        WorkspaceFieldVO field = new WorkspaceFieldVO();
        field.setFieldId(id);
        field.setName(name);
        field.setType(type);
        field.setRequired(required);
        return field;
    }

    private static WorkspacePostSaveRequestVO request(String title, Object... pairs) {
        WorkspacePostSaveRequestVO request = new WorkspacePostSaveRequestVO();
        request.setTitle(title);
        request.setBody("<p>새 본문</p>");
        Map<String, Object> values = new LinkedHashMap<>();
        for (int i = 0; i < pairs.length; i += 2) {
            values.put((String) pairs[i], pairs[i + 1]);
        }
        request.setValues(values);
        return request;
    }

    private static ResponseStatusException thrown(Executable executable) {
        return assertThrows(ResponseStatusException.class, executable);
    }

    @SuppressWarnings("unchecked")
    private static ArgumentCaptor<Map<String, Object>> captor() {
        return ArgumentCaptor.forClass(Map.class);
    }

    @Test
    void createChecksRequiredAndUnknownFields() throws Exception {
        assertThat(thrown(() -> service.createPost(user, 10L, request("제목"))).getReason()).isEqualTo("업체: 필수 입력입니다.");
        assertThat(thrown(() -> service.createPost(user, 10L, request("제목", "f1", "가", "f99", "x"))).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        verify(dao, never()).insertPost(anyMap());

        service.createPost(user, 10L, request("제목", "f1", "나", "f2", "7"));
        ArgumentCaptor<Map<String, Object>> params = captor();
        verify(dao).insertPost(params.capture());
        assertThat((String) params.getValue().get("valuesJson")).contains("\"f1\":\"나\"", "\"f2\":7");
    }

    @Test
    void aWriterWhoIsNotTheAuthorChangesOnlyValuesAndStatus() throws Exception {
        stored("someone");
        service.updatePost(user, 5L, request("바꾼 제목", "f2", "9"));

        verify(dao, never()).updatePost(anyMap());
        ArgumentCaptor<Map<String, Object>> params = captor();
        verify(dao).updatePostValues(params.capture());
        assertThat(params.getValue()).doesNotContainKeys("title", "body");
        assertThat((String) params.getValue().get("valuesJson")).contains("\"f1\":\"가\"", "\"f2\":9");
    }

    @Test
    void aRoomWithoutFieldsKeepsAuthorOnlyEditing() throws Exception {
        stored("someone");
        when(dao.selectFields(anyMap())).thenReturn(new ArrayList<>());
        assertThat(thrown(() -> service.updatePost(user, 5L, request("바꾼 제목"))).getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void aStaleEditIsRejected() throws Exception {
        when(dao.updatePost(anyMap())).thenReturn(0);
        WorkspacePostSaveRequestVO request = request("제목", "f1", "가");
        request.setUpdatedAt("2027-01-01T08:00:00.000000");
        ResponseStatusException error = thrown(() -> service.updatePost(user, 5L, request));
        assertThat(error.getStatus()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(error.getReason()).isEqualTo("다른 사용자가 먼저 수정했습니다. 다시 열어 주세요.");
    }

    @Test
    void onlyTheAuthorOrARoomAdminDeletesAPost() throws Exception {
        stored("someone");
        assertThat(thrown(() -> service.deletePost(user, 5L)).getReason()).isEqualTo("삭제 권한이 없습니다.");
        verify(dao, never()).softDeletePost(anyMap());

        when(access.requireRoomLevel(any(), any(), anyLong(), anyInt(), anyString())).thenReturn(3);
        service.deletePost(user, 5L);
        ArgumentCaptor<Map<String, Object>> params = captor();
        verify(dao).softDeletePost(params.capture());
        assertThat(params.getValue()).containsEntry("tenantId", 1L).containsEntry("postId", 5L);
    }

    @Test
    @SuppressWarnings("unchecked")
    void updatingValuesKeepsTitleBodyAndStatus() throws Exception {
        stored("someone");
        service.updateValues(user, 5L, request(null, "f2", 9));

        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(dao).updatePostValues(params.capture());
        assertThat(params.getValue()).doesNotContainKeys("title", "body").containsEntry("columnId", null);
        assertThat((String) params.getValue().get("valuesJson")).contains("\"f1\":\"가\"", "\"f2\":9");
    }

    @Test
    void updatingValuesRejectsClearingARequiredFieldAndStaleEdits() throws Exception {
        assertThat(thrown(() -> service.updateValues(user, 5L, request(null, "f1", null))).getMessage()).contains("업체");
        when(dao.updatePostValues(anyMap())).thenReturn(0);
        assertThat(thrown(() -> service.updateValues(user, 5L, request(null, "f2", 1))).getStatus().value()).isEqualTo(409);
    }
}
