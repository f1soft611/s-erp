package egovframework.let.system.history.change.service.impl;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.HashMap;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.transaction.PlatformTransactionManager;

import egovframework.let.system.history.change.domain.model.SystemChangeHistoryVO;
import egovframework.let.system.history.change.domain.repository.SystemChangeHistoryDAO;
import egovframework.let.system.history.change.service.ChangeDoc;

class SystemChangeHistoryServiceImplSystemCommentTest {

    private final SystemChangeHistoryDAO dao = mock(SystemChangeHistoryDAO.class);
    private final PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
    private final SystemCommentWriter writer = mock(SystemCommentWriter.class);
    private SystemChangeHistoryServiceImpl service;

    @BeforeEach
    void setUp() {
        when(writer.supports(any(ChangeDoc.class))).thenReturn(true);
        service = new SystemChangeHistoryServiceImpl(dao, txManager, writer);
    }

    private Map<String, Object> snap(String remark) {
        Map<String, Object> m = new HashMap<String, Object>();
        m.put("remark", remark);
        return m;
    }

    @Test
    void recordCreate_writesSystemCommentAfterHistory() throws Exception {
        service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", snap("a"));

        InOrder order = inOrder(dao, writer);
        order.verify(dao).insert(any(SystemChangeHistoryVO.class));
        order.verify(writer).record(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", "CREATE");
    }

    @Test
    void recordUpdate_withoutChange_writesNothing() throws Exception {
        service.recordUpdate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", snap("a"), snap("a"));

        verify(dao, never()).insert(any(SystemChangeHistoryVO.class));
        verify(writer, never()).record(any(ChangeDoc.class), anyLong(), anyString(), anyLong(), anyString(),
                anyString());
    }

    @Test
    void recordUpdateAndDelete_writeSystemComment() throws Exception {
        service.recordUpdate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", snap("a"), snap("b"));
        service.recordDelete(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", snap("b"));

        verify(writer).record(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", "UPDATE");
        verify(writer).record(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", "DELETE");
    }

    @Test
    void recordDeleteWithoutSystemComment_persistsHistoryOnly() throws Exception {
        service.recordDeleteWithoutSystemComment(ChangeDoc.SALES_STATEMENT, 71L, "hong", 10L, "ST-1",
                snap("deleted"));

        org.mockito.ArgumentCaptor<SystemChangeHistoryVO> historyRow =
                org.mockito.ArgumentCaptor.forClass(SystemChangeHistoryVO.class);
        verify(dao).insert(historyRow.capture());
        org.assertj.core.api.Assertions.assertThat(historyRow.getValue().getActionCd()).isEqualTo("DELETE");
        org.assertj.core.api.Assertions.assertThat(historyRow.getValue().getAfterSnapshot()).isNull();
        verify(writer, never()).record(any(ChangeDoc.class), anyLong(), anyString(), anyLong(), anyString(),
                anyString());
    }

    @Test
    void systemCommentFailure_keepsHistoryRow() throws Exception {
        doThrow(new IllegalStateException("comment down")).when(writer).record(any(ChangeDoc.class), anyLong(),
                anyString(), anyLong(), anyString(), anyString());

        assertThatCode(() -> service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", snap("a")))
                .doesNotThrowAnyException();

        verify(dao).insert(any(SystemChangeHistoryVO.class));
    }

    @Test
    void unregisteredCommentOwner_skipsComment() throws Exception {
        when(writer.supports(any(ChangeDoc.class))).thenReturn(false);

        service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", snap("a"));

        verify(dao).insert(any(SystemChangeHistoryVO.class));
        verify(writer, never()).record(any(ChangeDoc.class), anyLong(), anyString(), anyLong(), anyString(),
                anyString());
    }
}
