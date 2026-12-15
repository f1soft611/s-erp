package egovframework.let.groupware.activity.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.activity.domain.model.MyActivityItemVO;
import egovframework.let.groupware.activity.domain.model.MyActivityPageVO;
import egovframework.let.groupware.activity.domain.repository.MyActivityDAO;
import egovframework.let.system.history.service.SystemHistoryAccessGuard;

class MyActivityServiceImplTest {
    private final MyActivityDAO dao = mock(MyActivityDAO.class);
    private final SystemHistoryAccessGuard guard = mock(SystemHistoryAccessGuard.class);
    private final MyActivityServiceImpl service = new MyActivityServiceImpl(dao, guard);
    private final LoginVO user = new LoginVO();

    MyActivityServiceImplTest() {
        user.setTenantId(71L);
        user.setId("hong");
        user.setUniqId("12");
    }

    private MyActivityItemVO row(String kind, int order, long id, String docType, String action, String key) {
        MyActivityItemVO vo = new MyActivityItemVO();
        vo.setKind(kind);
        vo.setSourceOrder(order);
        vo.setSourceId(id);
        vo.setDocType(docType);
        vo.setActionCd(action);
        vo.setDocId(5L);
        vo.setOccurredKey(key);
        vo.setOccurredAt(new Timestamp(1000L));
        return vo;
    }

    @Test
    void queriesOnlyTheCallersTenantAndBothIdentifiersWithAnExtraRowProbe() throws Exception {
        when(dao.selectActivities(anyMap())).thenReturn(new ArrayList<MyActivityItemVO>());

        service.list(user, null, null, null, null, 20, null);

        ArgumentCaptor<Map<String, Object>> query = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectActivities(query.capture());
        assertThat(query.getValue()).containsEntry("tenantId", 71L).containsEntry("limit", 21);
        assertThat(query.getValue().get("userIds")).isEqualTo(Arrays.asList("hong", "12"));
    }

    @Test
    void pagesWithACursorBuiltFromTheLastReturnedRow() throws Exception {
        when(dao.selectActivities(anyMap())).thenReturn(Arrays.asList(
                row("CHANGE", 1, 9L, "NOTICE", "UPDATE", "2026-12-15T09:00:00.123456"),
                row("COMMENT", 2, 8L, "NOTICE", "CREATE", "2026-12-15T08:00:00.000001")));

        MyActivityPageVO page = service.list(user, null, null, null, null, 1, null);

        assertThat(page.getItems()).hasSize(1);
        assertThat(page.isHasNext()).isTrue();
        assertThat(page.getNextBefore()).isEqualTo("2026-12-15T09:00:00.123456|1|9");
    }

    @Test
    void decodesTheCursorIntoQueryParameters() throws Exception {
        when(dao.selectActivities(anyMap())).thenReturn(new ArrayList<MyActivityItemVO>());

        service.list(user, null, null, null, null, 20, "2026-12-15T09:00:00.123456|2|44");

        ArgumentCaptor<Map<String, Object>> query = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectActivities(query.capture());
        assertThat(query.getValue()).containsEntry("cursorAt", "2026-12-15T09:00:00.123456")
                .containsEntry("cursorSource", 2).containsEntry("cursorId", 44L);
    }

    @Test
    void rejectsMalformedInputBeforeQuerying() throws Exception {
        String[] badCursors = {"x", "2026-12-15|1|1", "2026-12-15T09:00:00.1|9|1", "2026-12-15T09:00:00.1|1|-1"};
        for (String cursor : badCursors) {
            assertThatThrownBy(() -> service.list(user, null, null, null, null, 20, cursor)).as(cursor)
                    .isInstanceOfSatisfying(ResponseStatusException.class,
                            e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        }
        assertThatThrownBy(() -> service.list(user, "OTHER", null, null, null, 20, null))
                .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.list(user, null, "NOPE", null, null, 20, null))
                .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.list(user, null, null, "2026-01-01", null, 20, null))
                .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.list(user, null, null, "2026-02-01", "2026-01-01", 20, null))
                .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.list(user, null, null, "2025-01-01", "2026-12-31", 20, null))
                .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.list(user, null, null, null, null, 0, null))
                .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.list(user, null, null, null, null, 51, null))
                .isInstanceOf(ResponseStatusException.class);
        verify(dao, never()).selectActivities(anyMap());
    }

    @Test
    void passesFiltersAndTheInclusivePeriodToTheQuery() throws Exception {
        when(dao.selectActivities(anyMap())).thenReturn(new ArrayList<MyActivityItemVO>());

        service.list(user, "COMMENT", "SALES", "2026-12-01", "2026-12-15", 20, null);

        ArgumentCaptor<Map<String, Object>> query = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectActivities(query.capture());
        assertThat(query.getValue()).containsEntry("kind", "COMMENT").containsEntry("moduleCd", "SALES");
        assertThat(query.getValue().get("fromAt")).isEqualTo(Timestamp.valueOf("2026-12-01 00:00:00"));
        assertThat(query.getValue().get("toBefore")).isEqualTo(Timestamp.valueOf("2026-12-16 00:00:00"));
    }

    @Test
    void marksOpenableByMenuReadPermissionCheckedOncePerDocTypeAndNeverForDeletes() throws Exception {
        when(dao.selectActivities(anyMap())).thenReturn(Arrays.asList(
                row("CHANGE", 1, 3L, "SALES_ORDER", "UPDATE", "a|1|3"),
                row("COMMENT", 2, 2L, "SALES_ORDER", "CREATE", "a|2|2"),
                row("CHANGE", 1, 1L, "NOTICE", "DELETE", "a|1|1"),
                row("CHANGE", 1, 0L, "WORKSPACE_POST", "UPDATE", "a|1|0")));
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN, "x"))
                .when(guard).requireRead(user, "/groupware/community/workspace");

        List<MyActivityItemVO> items = service.list(user, null, null, null, null, 20, null).getItems();

        assertThat(items.get(0).isCanOpen()).isTrue();
        assertThat(items.get(0).getDocTypeLabel()).isEqualTo("수주");
        assertThat(items.get(1).isCanOpen()).isTrue();
        assertThat(items.get(2).isCanOpen()).isFalse();
        assertThat(items.get(3).isCanOpen()).isFalse();
        verify(guard, times(1)).requireRead(user, "/sales/order/status");
        verify(guard, never()).requireRead(eq(user), eq("/groupware/community/notice"));
    }

    @Test
    void commentExcerptIsPlainTextOfAtMost80Characters() throws Exception {
        MyActivityItemVO comment = row("COMMENT", 2, 2L, "NOTICE", "CREATE", "a|2|2");
        StringBuilder longText = new StringBuilder("<p>안녕&nbsp;하세요 <b>굵게</b></p><script>x()</script>");
        for (int i = 0; i < 100; i++) {
            longText.append("가");
        }
        comment.setExcerpt(longText.toString());
        when(dao.selectActivities(anyMap())).thenReturn(Arrays.asList(comment));

        String excerpt = service.list(user, null, null, null, null, 20, null).getItems().get(0).getExcerpt();

        assertThat(excerpt).startsWith("안녕 하세요 굵게").doesNotContain("<").doesNotContain("x()");
        assertThat(excerpt.length()).isLessThanOrEqualTo(80);
    }

    @Test
    void anUnknownDocTypeIsKeptButNotOpenable() throws Exception {
        when(dao.selectActivities(anyMap())).thenReturn(Arrays.asList(row("COMMENT", 2, 2L, "SOMETHING_NEW", "CREATE", "a|2|2")));

        MyActivityItemVO item = service.list(user, null, null, null, null, 20, null).getItems().get(0);

        assertThat(item.isCanOpen()).isFalse();
        assertThat(item.getDocTypeLabel()).isEqualTo("SOMETHING_NEW");
        verify(guard, never()).requireRead(eq(user), org.mockito.ArgumentMatchers.anyString());
    }
}
