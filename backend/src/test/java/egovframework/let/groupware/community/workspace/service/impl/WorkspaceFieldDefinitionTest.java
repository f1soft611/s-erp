package egovframework.let.groupware.community.workspace.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.groupware.community.workspace.domain.model.WorkspaceFieldVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;

class WorkspaceFieldDefinitionTest {

    private final WorkspaceDAO dao = mock(WorkspaceDAO.class);
    private final WorkspaceFieldSupport support = new WorkspaceFieldSupport(dao, null);

    private static WorkspaceFieldVO field(Long id, String name, String type) {
        WorkspaceFieldVO field = new WorkspaceFieldVO();
        field.setFieldId(id);
        field.setName(name);
        field.setType(type);
        return field;
    }

    private static WorkspaceRoomSaveRequestVO request(WorkspaceFieldVO... fields) {
        WorkspaceRoomSaveRequestVO request = new WorkspaceRoomSaveRequestVO();
        request.setFields(new ArrayList<>(Arrays.asList(fields)));
        return request;
    }

    private String reason(WorkspaceRoomSaveRequestVO request) {
        return assertThrows(ResponseStatusException.class, () -> support.validateDefinitions(request)).getReason();
    }

    @Test
    void rejectsReservedAndDuplicateNamesAndWrongDesignations() {
        assertThat(reason(request(field(null, "상태", "TEXT")))).isEqualTo("상태는 기본 항목 이름입니다.");
        assertThat(reason(request(field(null, "업체", "TEXT"), field(null, "업체", "TEXT"))))
                .isEqualTo("항목 이름이 중복되었습니다: 업체");
        assertThat(reason(request(field(null, "목록", "SELECT")))).isEqualTo("선택 항목을 1개 이상 입력하세요.");
        WorkspaceRoomSaveRequestVO wrong = request(field(null, "업체", "TEXT"));
        wrong.setAssigneeFieldIndex(0);
        assertThat(reason(wrong)).isEqualTo("담당자는 사용자 항목만 지정할 수 있습니다.");
    }

    @Test
    void doesNotChangeTheTypeOfAFieldThatHasValues() throws Exception {
        when(dao.selectFields(anyMap())).thenAnswer(call -> new ArrayList<>(Arrays.asList(field(1L, "수량", "NUMBER"))));
        when(dao.countPostsWithValue(anyMap())).thenReturn(2);
        Map<String, Object> actor = new java.util.HashMap<>();
        actor.put("tenantId", 1L);

        assertThat(assertThrows(ResponseStatusException.class,
                () -> support.save(actor, 10L, request(field(1L, "수량", "TEXT")))).getReason())
                .isEqualTo("값이 있는 항목은 종류를 바꿀 수 없습니다.");
        verify(dao, never()).updateField(anyMap());
    }

    @Test
    void hidesRemovedFieldsAndStoresDesignations() throws Exception {
        when(dao.selectFields(anyMap())).thenAnswer(call -> new ArrayList<>(Arrays.asList(field(1L, "옛 항목", "TEXT"))));
        when(dao.insertField(anyMap())).thenReturn(2L);
        Map<String, Object> actor = new java.util.HashMap<>();
        actor.put("tenantId", 1L);
        WorkspaceRoomSaveRequestVO request = request(field(null, "담당", "USER"));
        request.setAssigneeFieldIndex(0);

        support.save(actor, 10L, request);

        verify(dao).softDeleteField(anyMap());
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(dao).updateRoomDesignations(params.capture());
        assertThat(params.getValue()).containsEntry("assigneeFieldId", 2L).containsEntry("startFieldId", null);
    }
}
