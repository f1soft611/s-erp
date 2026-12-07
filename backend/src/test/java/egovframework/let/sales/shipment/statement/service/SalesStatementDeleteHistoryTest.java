package egovframework.let.sales.shipment.statement.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.sales.shipment.statement.domain.repository.SalesStatementDAO;
import egovframework.let.sales.shipment.statement.service.impl.SalesStatementServiceImpl;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

class SalesStatementDeleteHistoryTest {

    private final SalesStatementDAO dao = mock(SalesStatementDAO.class);
    private final IdSequenceService sequence = mock(IdSequenceService.class);
    private final SystemPolicyService systemPolicyService = mock(SystemPolicyService.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);

    private SalesStatementServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new SalesStatementServiceImpl(dao, sequence, systemPolicyService, history,
                org.mockito.Mockito.mock(egovframework.let.sales.order.status.service.SalesLineStatusService.class));
    }

    @Test
    void deleteRecordsDeletedStatementSnapshotAfterBusinessWrites() throws Exception {
        Map<String, Object> header = new HashMap<String, Object>();
        header.put("statementNo", "ST-001");
        header.put("statementDt", "2026-12-03");

        Map<String, Object> detail = new HashMap<String, Object>();
        detail.put("materialName", "Part A");
        detail.put("quantity", 2);

        when(dao.selectHeader(anyMap())).thenReturn(header);
        when(dao.selectDetails(anyMap())).thenReturn(Arrays.asList(detail));
        when(dao.deleteHeader(anyMap())).thenReturn(1);
        when(dao.clearSourceDetailLinks(anyMap())).thenReturn(1);

        service.delete(1L, "tester", 10L);

        ArgumentCaptor<Object> snapshot = ArgumentCaptor.forClass(Object.class);
        InOrder inOrder = org.mockito.Mockito.inOrder(dao, history);
        inOrder.verify(dao).selectHeader(anyMap());
        inOrder.verify(dao).selectDetails(anyMap());
        inOrder.verify(dao).deleteHeader(anyMap());
        inOrder.verify(dao).clearSourceDetailLinks(anyMap());
        inOrder.verify(history).recordDelete(eq(ChangeDoc.SALES_STATEMENT), eq(1L),
                eq("tester"), eq(10L), eq("ST-001"), snapshot.capture());
        assertThat(snapshot.getValue()).isInstanceOf(Map.class);
        Map<?, ?> aggregate = (Map<?, ?>) snapshot.getValue();
        assertThat(aggregate.get("statementNo")).isEqualTo("ST-001");
        assertThat(aggregate.get("details")).isInstanceOf(List.class);
        List<?> details = (List<?>) aggregate.get("details");
        assertThat(details).hasSize(1);
        assertThat(details.get(0)).isInstanceOf(Map.class);
        assertThat(((Map<?, ?>) details.get(0)).get("materialName")).isEqualTo("Part A");
    }

    @Test
    void deleteDoesNotRecordHistoryWhenHeaderWasNotDeleted() throws Exception {
        when(dao.selectHeader(anyMap())).thenReturn(new HashMap<String, Object>());
        when(dao.selectDetails(anyMap())).thenReturn(Arrays.<Map<String, Object>>asList());
        when(dao.deleteHeader(anyMap())).thenReturn(0);

        assertThatThrownBy(() -> service.delete(1L, "tester", 10L))
                .isInstanceOf(ResponseStatusException.class);

        verify(history, never()).recordDelete(any(), any(), any(), any(), any(), any());
        verify(history, never()).recordDelete(any(), any(), any(), any(), any(), any());
    }

    @Test
    void deleteLocksTheDeliveryDetailsBeforeCheckingForClosedOnes() throws Exception {
        Map<String, Object> header = new HashMap<String, Object>();
        header.put("statementNo", "ST-001");
        header.put("statementDt", "2026-12-03");
        when(dao.selectHeader(anyMap())).thenReturn(header);
        when(dao.selectDetails(anyMap())).thenReturn(Arrays.<Map<String, Object>>asList());
        when(dao.deleteHeader(anyMap())).thenReturn(1);

        service.delete(1L, "tester", 10L);

        // 마감과 동시에 실행돼도 가드가 무력화되지 않도록 출하 상세를 먼저 잠근 뒤 마감 여부를 센다.
        InOrder inOrder = org.mockito.Mockito.inOrder(dao);
        inOrder.verify(dao).lockDeliveryDetailsByStatement(anyMap());
        inOrder.verify(dao).countClosedDetailsByStatement(anyMap());
        inOrder.verify(dao).deleteHeader(anyMap());
    }
}
