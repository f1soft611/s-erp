package egovframework.let.groupware.community.works.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.works.domain.model.WorksChartResultVO;
import egovframework.let.groupware.community.works.domain.model.WorksChartVO;
import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.works.service.WorksAccessService;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;

class WorksChartServiceImplTest {

    private final WorksDAO dao = mock(WorksDAO.class);
    private final WorkspaceAccessService menuAccess = mock(WorkspaceAccessService.class);
    private final WorksAccessService access = mock(WorksAccessService.class);
    private final WorksChartServiceImpl service = new WorksChartServiceImpl(dao, menuAccess, access);
    private final LoginVO user = new LoginVO();

    private static WorksColumnVO column(long id, String name, String type) {
        WorksColumnVO column = new WorksColumnVO();
        column.setColumnId(id);
        column.setName(name);
        column.setType(type);
        return column;
    }

    private static WorksChartVO chart(Long group, String measure, Long sum, String type) {
        WorksChartVO chart = new WorksChartVO();
        chart.setGroupColumnId(group);
        chart.setMeasure(measure);
        chart.setSumColumnId(sum);
        chart.setType(type);
        return chart;
    }

    private static Map<String, Object> point(String key, int amount) {
        Map<String, Object> point = new HashMap<>();
        point.put("group_key", key);
        point.put("amount", BigDecimal.valueOf(amount));
        return point;
    }

    @BeforeEach
    void setUp() throws Exception {
        user.setTenantId(1L);
        user.setId("login1");
        WorkspaceUserVO me = new WorkspaceUserVO();
        me.setUserId(7L);
        when(menuAccess.requireUser(user)).thenReturn(me);
        WorksColumnVO status = column(1, "상태", "SELECT");
        status.setOptionsJson("[{\"id\":\"a\",\"name\":\"대기\"},{\"id\":\"b\",\"name\":\"완료\"}]");
        when(dao.selectColumns(anyMap())).thenReturn(Arrays.asList(status, column(2, "점검일", "DATE"),
                column(3, "금액", "NUMBER"), column(4, "부서", "DEPARTMENT")));
    }

    private static HttpStatus statusOf(org.junit.jupiter.api.function.Executable action) {
        return assertThrows(ResponseStatusException.class, action).getStatus();
    }

    private static String spec(WorksChartVO chart) {
        return chart.getGroupColumnId() + ":" + chart.getMeasure() + ":" + chart.getSumColumnId() + ":" + chart.getType();
    }

    @Test
    void buildsDefaultChartsFromTheColumnsWhenNothingIsSaved() throws Exception {
        WorksChartResultVO result = service.listCharts(user, 5L, null, null, null, null);
        assertThat(result.isSaved()).isFalse();
        assertThat(result.getItems()).extracting(WorksChartServiceImplTest::spec)
                .containsExactly("1:COUNT:null:DONUT", "2:SUM:3:COLUMN", "4:SUM:3:BAR");
    }

    @Test
    void labelsAndOrdersTheDataWithTheSameConditionsAsTheRows() throws Exception {
        when(dao.selectChartSettings(anyMap()))
                .thenReturn("[{\"groupColumnId\":1,\"measure\":\"COUNT\",\"type\":\"BAR\"},"
                        + "{\"groupColumnId\":99,\"measure\":\"COUNT\",\"type\":\"BAR\"}]");
        when(dao.selectChartData(anyMap())).thenReturn(Arrays.asList(point("a", 1), point(null, 2), point("b", 5)));
        WorksChartResultVO result = service.listCharts(user, 5L, "10%", null, "2026-01-01", "2026-01-31");
        assertThat(result.isSaved()).isTrue();
        // 지워진 컬럼의 차트는 빼고, 값이 큰 순서로 이름을 붙인다.
        assertThat(result.getItems()).hasSize(1);
        assertThat(result.getItems().get(0).getData()).extracting(p -> p.getLabel()).containsExactly("완료", "(없음)", "대기");
        verify(dao).selectChartData(argThat(p -> "c1".equals(p.get("groupKey")) && p.get("sumKey") == null
                && "2026-01-01".equals(p.get("createdFrom")) && "10\\%".equals(p.get("keyword"))));
    }

    @Test
    void readerSavesOwnChartsUpToFour() throws Exception {
        service.saveCharts(user, 5L, Arrays.asList(chart(1L, "COUNT", null, "BAR"), chart(4L, "SUM", 3L, "DONUT")));
        verify(dao).upsertChartSettings(argThat(p -> Long.valueOf(7L).equals(p.get("userId"))
                && String.valueOf(p.get("chartsJson")).contains("\"sumColumnId\":3")
                && !String.valueOf(p.get("chartsJson")).contains("data")));
        List<WorksChartVO> five = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            five.add(chart(1L, "COUNT", null, "BAR"));
        }
        assertThat(statusOf(() -> service.saveCharts(user, 5L, five))).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void rejectsChartsThatDoNotFitTheColumns() throws Exception {
        for (WorksChartVO bad : new WorksChartVO[] { chart(99L, "COUNT", null, "BAR"), chart(3L, "COUNT", null, "BAR"),
                chart(1L, "SUM", null, "BAR"), chart(1L, "SUM", 1L, "BAR"), chart(1L, "AVG", null, "BAR"),
                chart(1L, "COUNT", null, "PIE"), null }) {
            assertThat(statusOf(() -> service.saveCharts(user, 5L, Arrays.asList(bad)))).isEqualTo(HttpStatus.BAD_REQUEST);
        }
        verify(dao, never()).upsertChartSettings(anyMap());
    }

    @Test
    void resetDeletesOnlyMySetting() throws Exception {
        service.resetCharts(user, 5L);
        verify(dao).deleteChartSettings(argThat(p -> Long.valueOf(7L).equals(p.get("userId"))
                && Long.valueOf(5L).equals(p.get("appId"))));
    }
}
