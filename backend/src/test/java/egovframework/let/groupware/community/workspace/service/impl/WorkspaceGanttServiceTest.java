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
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGanttItemVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGanttVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;

class WorkspaceGanttServiceTest {

    private final WorkspaceDAO dao = mock(WorkspaceDAO.class);
    private final WorkspaceAccessService access = mock(WorkspaceAccessService.class);
    private final WorkspaceGanttServiceImpl service = new WorkspaceGanttServiceImpl(dao, access);
    private final LoginVO user = new LoginVO();
    private final WorkspaceRoomVO room = new WorkspaceRoomVO();

    @BeforeEach
    void setUp() throws Exception {
        user.setTenantId(1L);
        room.setStartFieldId(3L);
        room.setEndFieldId(4L);
        when(dao.selectRoomById(anyMap())).thenReturn(room);
    }

    @Test
    @SuppressWarnings("unchecked")
    void queriesByTheDesignatedDateFields() throws Exception {
        service.gantt(user, 10L, "2026-12-28", "2027-02-07");

        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectGanttItems(params.capture());
        assertThat(params.getValue()).containsEntry("startKey", "f3").containsEntry("endKey", "f4")
                .containsEntry("assigneeKey", "").containsEntry("tenantId", 1L);
        verify(access).requireRoomLevel(any(), any(), anyLong(), anyInt(), anyString());
    }

    @Test
    void aRoomWithoutBothDateFieldsIsRejected() throws Exception {
        room.setEndFieldId(null);
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.gantt(user, 10L, "2026-12-28", "2027-02-07"));
        assertThat(error.getReason()).contains("시작일");
        verify(dao, never()).selectGanttItems(anyMap());
    }

    @Test
    void rejectsAPeriodThatIsTooLongOrBackwards() {
        assertThrows(ResponseStatusException.class, () -> service.gantt(user, 10L, "2027-01-01", "2027-12-31"));
        assertThrows(ResponseStatusException.class, () -> service.gantt(user, 10L, "2027-02-01", "2027-01-01"));
        assertThrows(ResponseStatusException.class, () -> service.gantt(user, 10L, "x", "2027-01-01"));
    }

    @Test
    void marksTheResultWhenThereAreMoreThanFiveHundred() throws Exception {
        List<WorkspaceGanttItemVO> many = new ArrayList<>();
        for (int i = 0; i < 501; i++) {
            many.add(new WorkspaceGanttItemVO());
        }
        when(dao.selectGanttItems(anyMap())).thenReturn(many);
        when(dao.countUndatedPosts(anyMap())).thenReturn(2L);

        WorkspaceGanttVO result = service.gantt(user, 10L, "2026-12-28", "2027-02-07");

        assertThat(result.getItems()).hasSize(500);
        assertThat(result.isTruncated()).isTrue();
        assertThat(result.getUndated()).isEqualTo(2L);
    }
}
