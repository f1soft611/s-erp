package egovframework.let.groupware.community.works.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowBatchRequestVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowPageVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowVO;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.works.service.WorksAccessService;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;

class WorksRowServiceImplTest {

    private final WorksDAO dao = mock(WorksDAO.class);
    private final WorkspaceDAO workspaceDAO = mock(WorkspaceDAO.class);
    private final WorkspaceAccessService menuAccess = mock(WorkspaceAccessService.class);
    private final WorksAccessService access = mock(WorksAccessService.class);
    private final WorksRowServiceImpl service = new WorksRowServiceImpl(dao, workspaceDAO, menuAccess, access);
    private final LoginVO user = new LoginVO();
    private final WorkspaceUserVO me = new WorkspaceUserVO();

    @BeforeEach
    void setUp() throws Exception {
        user.setTenantId(1L);
        user.setId("login1");
        me.setUserId(7L);
        when(menuAccess.requireUser(user)).thenReturn(me);
        WorksColumnVO text = new WorksColumnVO();
        text.setColumnId(1L);
        text.setName("내용");
        text.setType("TEXT");
        WorksColumnVO person = new WorksColumnVO();
        person.setColumnId(2L);
        person.setName("담당자");
        person.setType("USER");
        when(dao.selectColumns(anyMap())).thenReturn(Arrays.asList(text, person));
        when(workspaceDAO.selectExistingUserIds(anyMap())).thenReturn(Collections.singletonList(7L));
        when(dao.updateRow(anyMap())).thenReturn(1);
        when(dao.softDeleteRow(anyMap())).thenReturn(1);
    }

    private static WorksRowVO row(Long rowId, Object person) {
        WorksRowVO row = new WorksRowVO();
        row.setRowId(rowId);
        row.setUpdatedAt("t");
        Map<String, Object> values = new HashMap<>();
        values.put("c1", "내용");
        values.put("c2", person);
        row.setValues(values);
        return row;
    }

    private static HttpStatus statusOf(org.junit.jupiter.api.function.Executable action) {
        return assertThrows(ResponseStatusException.class, action).getStatus();
    }

    @Test
    @SuppressWarnings("unchecked")
    void listTurnsFiltersIntoTypedConditions() throws Exception {
        service.listRows(user, 5L, 1, 100, null,
                "[{\"columnId\":1,\"value\":\" 10% \"},{\"columnId\":2,\"value\":\"\"}]", null, null);
        verify(dao).selectRows(argThat(p -> {
            List<Map<String, Object>> filters = (List<Map<String, Object>>) p.get("filters");
            return filters.size() == 1 && "c1".equals(filters.get(0).get("key"))
                    && "TEXT".equals(filters.get(0).get("type")) && "10\\%".equals(filters.get(0).get("value"));
        }));
    }

    @Test
    void listRejectsUnknownColumnsAndBrokenFilters() {
        for (String filters : new String[] { "[{\"columnId\":99,\"value\":\"a\"}]", "{", "[null]" }) {
            assertThat(statusOf(() -> service.listRows(user, 5L, 1, 100, null, filters, null, null))).as(filters)
                    .isEqualTo(HttpStatus.BAD_REQUEST);
        }
    }

    @Test
    void listAlwaysHasACreatedRange() throws Exception {
        service.listRows(user, 5L, 1, 100, null, null, null, "2026-03-31");
        verify(dao).selectRows(argThat(p -> "2026-02-28".equals(p.get("createdFrom"))
                && "2026-03-31".equals(p.get("createdTo"))));
        assertThat(statusOf(() -> service.listRows(user, 5L, 1, 100, null, null, "2026-13-01", null)))
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void readerCannotBatchSave403() throws Exception {
        when(access.requireAppLevel(any(), any(), anyLong(), eq(2), anyString()))
                .thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN));
        WorksRowBatchRequestVO batch = new WorksRowBatchRequestVO();
        batch.getCreated().add(row(null, 7));
        assertThat(statusOf(() -> service.saveRows(user, 5L, batch))).isEqualTo(HttpStatus.FORBIDDEN);
        verify(dao, never()).insertRow(anyMap());
    }

    @Test
    void rejectsOtherTenantUserBeforeWriting() throws Exception {
        WorksRowBatchRequestVO batch = new WorksRowBatchRequestVO();
        batch.getCreated().add(row(null, 7));
        batch.getCreated().add(row(null, 99));
        assertThat(statusOf(() -> service.saveRows(user, 5L, batch))).isEqualTo(HttpStatus.BAD_REQUEST);
        verify(dao, never()).insertRow(anyMap());
    }

    @Test
    void conflictOnOneRowIs409() throws Exception {
        when(dao.updateRow(anyMap())).thenReturn(1, 0);
        WorksRowBatchRequestVO batch = new WorksRowBatchRequestVO();
        batch.getUpdated().add(row(1L, 7));
        batch.getUpdated().add(row(2L, 7));
        assertThat(statusOf(() -> service.saveRows(user, 5L, batch))).isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void savesCreatedUpdatedAndDeleted() throws Exception {
        WorksRowBatchRequestVO batch = new WorksRowBatchRequestVO();
        batch.getCreated().add(row(null, 7));
        batch.getUpdated().add(row(1L, null));
        batch.getDeleted().add(row(2L, null));
        service.saveRows(user, 5L, batch);
        verify(dao).insertRow(argThat(p -> String.valueOf(p.get("valuesJson")).contains("\"c2\":7")));
        verify(dao).updateRow(argThat(p -> String.valueOf(p.get("valuesJson")).contains("\"c2\":null")));
        verify(dao).softDeleteRow(argThat(p -> Long.valueOf(2L).equals(p.get("rowId"))));
    }

    @Test
    void listEscapesKeywordCapsSizeAndAddsLabels() throws Exception {
        WorksRowVO stored = new WorksRowVO();
        stored.setRowId(1L);
        stored.setValuesJson("{\"c1\":\"내용\",\"c2\":7}");
        when(dao.selectRows(anyMap())).thenReturn(Collections.singletonList(stored));
        when(dao.countRows(anyMap())).thenReturn(1);
        Map<String, Object> name = new HashMap<>();
        name.put("id", 7L);
        name.put("name", "김담당");
        when(dao.selectUserNames(anyMap())).thenReturn(Collections.singletonList(name));

        WorksRowPageVO page = service.listRows(user, 5L, 0, 9999, "10%_", null, null, null);

        verify(dao).selectRows(argThat(p -> "10\\%\\_".equals(p.get("keyword"))
                && Integer.valueOf(500).equals(p.get("size")) && Integer.valueOf(0).equals(p.get("offset"))));
        assertThat(page.getItems().get(0).getLabels()).containsEntry("c2", "김담당");
        assertThat(page.getTotal()).isEqualTo(1);
    }
}
