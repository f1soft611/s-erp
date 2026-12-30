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
import egovframework.let.groupware.community.works.domain.model.WorksImportRowVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowBatchRequestVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowPageVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowVO;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.works.service.WorksAccessService;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.groupware.community.works.domain.model.WorksAppVO;
import egovframework.let.groupware.notification.service.NotificationService;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

class WorksRowServiceImplTest {

    private final WorksDAO dao = mock(WorksDAO.class);
    private final WorkspaceDAO workspaceDAO = mock(WorkspaceDAO.class);
    private final WorkspaceAccessService menuAccess = mock(WorkspaceAccessService.class);
    private final WorksAccessService access = mock(WorksAccessService.class);
    private final NotificationService notifications = mock(NotificationService.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private final WorksRowServiceImpl service =
            new WorksRowServiceImpl(dao, workspaceDAO, menuAccess, access, notifications, history);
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

    /** 서블릿 XSS 필터가 요청 파라미터의 따옴표·꺾쇠를 문자 참조로 바꿔서 넘긴다. */
    @Test
    @SuppressWarnings("unchecked")
    void listReadsConditionsEscapedByTheRequestFilter() throws Exception {
        service.listRows(user, 5L, 1, 100, "&quot;A&quot;",
                "[{&quot;columnId&quot;:1,&quot;value&quot;:&quot;O&apos;Brien &lt;1&gt;&quot;}]", null, null);
        verify(dao).selectRows(argThat(p -> {
            List<Map<String, Object>> filters = (List<Map<String, Object>>) p.get("filters");
            return "\"A\"".equals(p.get("keyword")) && "O'Brien <1>".equals(filters.get(0).get("value"));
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

    private void notifyOn() throws Exception {
        WorksAppVO app = new WorksAppVO();
        app.setName("정비대장");
        app.setNotify(true);
        app.setAssigneeColumnId(2L);
        when(dao.selectAppById(anyMap())).thenReturn(app);
        when(workspaceDAO.selectExistingUserIds(anyMap())).thenReturn(Arrays.asList(7L, 8L, 9L));
        // 9번은 표 조회 권한이 없다.
        when(dao.selectReaderUserIds(anyMap())).thenReturn(Arrays.asList(8L));
        when(dao.insertNotify(anyMap())).thenReturn(100L);
    }

    @Test
    void notifiesEachAssigneeOnceAndSkipsMeAndNonReaders() throws Exception {
        notifyOn();
        WorksRowBatchRequestVO batch = new WorksRowBatchRequestVO();
        batch.getCreated().add(row(null, 8));
        batch.getCreated().add(row(null, 8));
        batch.getCreated().add(row(null, 7));
        batch.getCreated().add(row(null, 9));
        service.saveRows(user, 5L, batch);
        verify(notifications).createEvent(1L, 8L, "WORKS_ROW_CHANGED", "WORKS_EVENT", 100L,
                "Works 업무 알림", "정비대장: 2건");
        verify(notifications, org.mockito.Mockito.times(1)).createEvent(anyLong(), anyLong(), anyString(), anyString(),
                anyLong(), anyString(), anyString());
    }

    private void stored(long rowId, String valuesJson, Long creatorUserId) throws Exception {
        WorksRowVO before = new WorksRowVO();
        before.setRowId(rowId);
        before.setValuesJson(valuesJson);
        before.setCreatorUserId(creatorUserId);
        when(dao.selectRowValues(anyMap())).thenReturn(Collections.singletonList(before));
    }

    private void update(Object assignee) throws Exception {
        WorksRowBatchRequestVO batch = new WorksRowBatchRequestVO();
        batch.getUpdated().add(row(1L, assignee));
        service.saveRows(user, 5L, batch);
    }

    private void verifyNotified(Long... userIds) throws Exception {
        for (Long userId : userIds) {
            verify(notifications).createEvent(1L, userId, "WORKS_ROW_CHANGED", "WORKS_EVENT", 100L,
                    "Works 업무 알림", "정비대장: 1건 · 내용");
        }
        verify(notifications, org.mockito.Mockito.times(userIds.length)).createEvent(anyLong(), anyLong(),
                anyString(), anyString(), anyLong(), anyString(), anyString());
    }

    @Test
    void anyValueChangedByOthersNotifiesAssigneeAndWriter() throws Exception {
        notifyOn();
        when(dao.selectReaderUserIds(anyMap())).thenReturn(Arrays.asList(8L, 9L));
        stored(1L, "{\"c1\":\"이전\",\"c2\":8}", 9L);
        update(8);
        verifyNotified(8L, 9L);
    }

    @Test
    void writerWhoIsAlsoAssigneeGetsOne() throws Exception {
        notifyOn();
        stored(1L, "{\"c1\":\"이전\",\"c2\":8}", 8L);
        update(8);
        verifyNotified(8L);
    }

    @Test
    void myOwnSaveNeverNotifiesMe() throws Exception {
        notifyOn();
        stored(1L, "{\"c1\":\"이전\",\"c2\":7}", 7L);
        update(7);
        verifyNotified();
    }

    @Test
    void savingWithoutAnyChangeStaysSilent() throws Exception {
        notifyOn();
        stored(1L, "{\"c1\":\"내용\",\"c2\":8}", 9L);
        update(8);
        verifyNotified();
    }

    @Test
    void appWithoutNotifyNeverNotifies() throws Exception {
        WorksRowBatchRequestVO batch = new WorksRowBatchRequestVO();
        batch.getCreated().add(row(null, 7));
        service.saveRows(user, 5L, batch);
        verify(notifications, never()).createEvent(anyLong(), anyLong(), anyString(), anyString(), anyLong(),
                anyString(), anyString());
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

    private void delete(long rowId) throws Exception {
        WorksRowBatchRequestVO batch = new WorksRowBatchRequestVO();
        batch.getDeleted().add(row(rowId, null));
        service.saveRows(user, 5L, batch);
    }

    @Test
    void deletingByOthersNotifiesAssigneeAndWriter() throws Exception {
        notifyOn();
        when(dao.selectReaderUserIds(anyMap())).thenReturn(Arrays.asList(8L, 9L));
        stored(1L, "{\"c1\":\"내용\",\"c2\":8}", 9L);
        delete(1L);
        for (Long userId : new Long[] { 8L, 9L }) {
            verify(notifications).createEvent(1L, userId, "WORKS_ROW_CHANGED", "WORKS_EVENT", 100L,
                    "Works 업무 알림", "정비대장: 삭제 1건 · 내용");
        }
    }

    @Test
    void historyIsRecordedWithColumnNamesAndDisplayValues() throws Exception {
        Map<String, Object> name = new HashMap<>();
        name.put("id", 8L);
        name.put("name", "이담당");
        when(dao.selectUserNames(anyMap())).thenReturn(Collections.singletonList(name));
        when(workspaceDAO.selectExistingUserIds(anyMap())).thenReturn(Collections.singletonList(8L));
        when(dao.insertRow(anyMap())).thenReturn(31L);
        stored(1L, "{\"c1\":\"이전\",\"c2\":8}", 9L);
        WorksRowBatchRequestVO batch = new WorksRowBatchRequestVO();
        batch.getCreated().add(row(null, 8));
        batch.getUpdated().add(row(1L, 8));
        service.saveRows(user, 5L, batch);
        Map<String, Object> after = new java.util.LinkedHashMap<>();
        after.put("내용", "내용");
        after.put("담당자", "이담당");
        Map<String, Object> before = new java.util.LinkedHashMap<>(after);
        before.put("내용", "이전");
        verify(history).recordCreate(ChangeDoc.WORKS_ROW, 1L, "login1", 31L, null, after);
        verify(history).recordUpdate(ChangeDoc.WORKS_ROW, 1L, "login1", 1L, null, before, after);
    }

    @Test
    void deletionIsRecorded() throws Exception {
        stored(1L, "{\"c1\":\"내용\"}", 9L);
        delete(1L);
        verify(history).recordDelete(org.mockito.ArgumentMatchers.eq(ChangeDoc.WORKS_ROW), anyLong(), anyString(),
                anyLong(), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.any());
    }

    @Test
    void rowHistoryChecksTheTableAndThatTheRowBelongsToIt() throws Exception {
        assertThat(statusOf(() -> service.rowHistory(user, 5L, 99L, 1, 20))).isEqualTo(HttpStatus.NOT_FOUND);
        when(dao.countRowInApp(anyMap())).thenReturn(1);
        service.rowHistory(user, 5L, 1L, 1, 20);
        verify(history).searchByDocument(argThat(search -> "WORKS_ROW".equals(search.getDocType())
                && Long.valueOf(1L).equals(search.getDocId()) && Long.valueOf(1L).equals(search.getTenantId())));
    }


    private static WorksImportRowVO imported(int rowNumber, String content, String person) {
        WorksImportRowVO row = new WorksImportRowVO();
        row.setRowNumber(rowNumber);
        row.getValues().put("내용", content);
        row.getValues().put("담당자", person);
        return row;
    }

    private static Map<String, Object> directoryUser(long id, String name, String employeeNo) {
        Map<String, Object> row = new HashMap<>();
        row.put("id", id);
        row.put("name", name);
        row.put("employeeNo", employeeNo);
        return row;
    }

    private void directory() throws Exception {
        when(dao.selectImportUsers(anyMap())).thenReturn(Arrays.asList(
                directoryUser(7L, "김담당", "E007"), directoryUser(8L, "이담당", "E008"), directoryUser(9L, "이담당", "E009")));
        when(workspaceDAO.selectExistingUserIds(anyMap())).thenReturn(Arrays.asList(7L, 8L, 9L));
    }

    @Test
    void importFindsUsersByEmployeeNumberOrUniqueNameAndInsertsEveryRow() throws Exception {
        directory();
        when(dao.insertRow(anyMap())).thenReturn(31L, 32L);
        assertThat(service.importRows(user, 5L, Arrays.asList(
                imported(2, "가", "E008"), imported(3, "나", "김담당")))).isEqualTo(2);
        verify(dao).insertRow(argThat(p -> String.valueOf(p.get("valuesJson")).contains("\"c2\":8")));
        verify(dao).insertRow(argThat(p -> String.valueOf(p.get("valuesJson")).contains("\"c2\":7")));
    }

    @Test
    void importRejectsTheWholeFileAndTellsEachRow() throws Exception {
        directory();
        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.importRows(user, 5L,
                Arrays.asList(imported(2, "가", "E008"), imported(3, "나", "이담당"), imported(4, "다", "없는사람"))));
        assertThat(error.getReason()).contains("3행 담당자").contains("사번").contains("4행 담당자");
        verify(dao, never()).insertRow(anyMap());
    }

    @Test
    void importRejectsUnknownHeadersAndTooManyRows() throws Exception {
        WorksImportRowVO unknown = imported(2, "가", "");
        unknown.getValues().put("없는열", "x");
        assertThat(statusOf(() -> service.importRows(user, 5L, Collections.singletonList(unknown))))
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(statusOf(() -> service.importRows(user, 5L, Collections.nCopies(501, imported(2, "가", "")))))
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(statusOf(() -> service.importRows(user, 5L, Collections.<WorksImportRowVO>emptyList())))
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

}
