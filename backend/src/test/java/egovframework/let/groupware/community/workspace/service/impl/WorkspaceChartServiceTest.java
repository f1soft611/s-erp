package egovframework.let.groupware.community.workspace.service.impl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.works.domain.model.WorksChartResultVO;
import egovframework.let.groupware.community.works.domain.model.WorksChartVO;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;

class WorkspaceChartServiceTest {

    private final WorkspaceDAO dao = mock(WorkspaceDAO.class);
    private final WorkspaceAccessService access = mock(WorkspaceAccessService.class);
    private final LoginVO user = new LoginVO();
    private WorkspaceChartServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        user.setTenantId(10L);
        WorkspaceUserVO me = new WorkspaceUserVO();
        me.setUserId(1L);
        when(access.requireUser(user)).thenReturn(me);
        WorkspaceColumnVO status = new WorkspaceColumnVO();
        status.setColumnId(31L);
        status.setName("접수");
        when(dao.selectColumns(anyMap())).thenReturn(Arrays.asList(status));
        when(dao.selectFields(anyMap())).thenReturn(new ArrayList<>());
        service = new WorkspaceChartServiceImpl(dao, mock(WorksDAO.class), access,
                new WorkspaceFieldSupport(dao, null));
    }

    private static WorksChartVO chart(long group) {
        WorksChartVO chart = new WorksChartVO();
        chart.setGroupColumnId(group);
        chart.setMeasure("COUNT");
        chart.setType("DONUT");
        return chart;
    }

    @Test
    @SuppressWarnings("unchecked")
    void countsByStatusWithTheSameConditionsAsTheTable() throws Exception {
        Map<String, Object> row = new HashMap<>();
        row.put("group_key", "31");
        row.put("amount", 4);
        when(dao.selectChartData(anyMap())).thenReturn(Collections.singletonList(row));

        WorksChartResultVO result =
                service.listCharts(user, 7L, null, "2027-01-01", "2027-01-31", null, "31");

        assertEquals("접수", result.getItems().get(0).getData().get(0).getLabel());
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectChartData(params.capture());
        assertEquals(Boolean.TRUE, params.getValue().get("byStatus"));
        assertEquals("2027-01-01", params.getValue().get("createdFrom"));
        assertEquals(Arrays.asList(31L), params.getValue().get("statusIds"));
    }

    @Test
    void refusesAChartOnSomethingTheRoomDoesNotHave() throws Exception {
        List<WorksChartVO> charts = Collections.singletonList(chart(9L));

        assertThrows(ResponseStatusException.class, () -> service.saveCharts(user, 7L, charts));
        verify(dao, never()).upsertChartSettings(anyMap());
    }
}
