package egovframework.let.system.history.change.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.Collections;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.transaction.PlatformTransactionManager;

import egovframework.let.system.history.change.domain.model.SystemChangeHistoryRowVO;
import egovframework.let.system.history.change.domain.model.SystemChangeHistorySearchVO;
import egovframework.let.system.history.change.domain.repository.SystemChangeHistoryDAO;
import egovframework.let.system.history.change.service.SystemChangeHistoryService.ChangeHistoryPage;
import egovframework.let.system.history.change.service.impl.SystemChangeHistoryServiceImpl;

class SystemChangeHistorySearchTest {

    private final SystemChangeHistoryDAO dao = mock(SystemChangeHistoryDAO.class);
    private final SystemChangeHistoryServiceImpl service =
            new SystemChangeHistoryServiceImpl(dao, mock(PlatformTransactionManager.class));

    private SystemChangeHistorySearchVO range() {
        SystemChangeHistorySearchVO search = new SystemChangeHistorySearchVO();
        search.setTenantId(1L);
        search.setFrom(LocalDate.of(2026, 12, 1));
        search.setTo(LocalDate.of(2026, 12, 7));
        return search;
    }

    private SystemChangeHistoryRowVO row(String docType) {
        SystemChangeHistoryRowVO row = new SystemChangeHistoryRowVO();
        row.setDocType(docType);
        return row;
    }

    @Test
    void unpagedRecentQueryIsPassedToMapper() throws Exception {
        SystemChangeHistorySearchVO search = range();
        search.setUnpaged(true);
        search.setRecentOnly(true);
        when(dao.selectCount(any(SystemChangeHistorySearchVO.class))).thenReturn(1L);
        when(dao.selectList(any(SystemChangeHistorySearchVO.class)))
                .thenReturn(Collections.singletonList(row("SALES_ORDER")));

        service.search(search);

        ArgumentCaptor<SystemChangeHistorySearchVO> captor = ArgumentCaptor.forClass(SystemChangeHistorySearchVO.class);
        verify(dao).selectList(captor.capture());
        assertThat(captor.getValue().isUnpaged()).isTrue();
        assertThat(captor.getValue().isRecentOnly()).isTrue();
    }

    @Test
    void searchRequiresTenant() throws Exception {
        SystemChangeHistorySearchVO search = range();
        search.setTenantId(null);

        assertThatThrownBy(() -> service.search(search)).isInstanceOf(IllegalArgumentException.class);
        verify(dao, never()).selectCount(any(SystemChangeHistorySearchVO.class));
    }

    @Test
    void searchEscapesLikeWildcardsAndEndsRangeAtNextMidnight() throws Exception {
        SystemChangeHistorySearchVO search = range();
        search.setKeyword("  50%_a\\b ");
        when(dao.selectCount(any(SystemChangeHistorySearchVO.class))).thenReturn(0L);

        ChangeHistoryPage page = service.search(search);

        ArgumentCaptor<SystemChangeHistorySearchVO> captor = ArgumentCaptor.forClass(SystemChangeHistorySearchVO.class);
        verify(dao).selectCount(captor.capture());
        assertThat(captor.getValue().getKeywordLike()).isEqualTo("50\\%\\_a\\\\b");
        assertThat(captor.getValue().getToBeforeAt().getTime() - captor.getValue().getFromAt().getTime())
                .isEqualTo(7L * 24 * 60 * 60 * 1000);
        assertThat(page.getTotal()).isZero();
        assertThat(page.getItems()).isEmpty();
        verify(dao, never()).selectList(any(SystemChangeHistorySearchVO.class));
    }

    @Test
    void searchNormalizesPagingAndFillsDocTypeLabels() throws Exception {
        SystemChangeHistorySearchVO search = range();
        search.setPage(3);
        search.setSize(999);
        when(dao.selectCount(any(SystemChangeHistorySearchVO.class))).thenReturn(2L);
        when(dao.selectList(any(SystemChangeHistorySearchVO.class)))
                .thenReturn(java.util.Arrays.asList(row("SALES_ORDER"), row("LEGACY_DOC")));

        ChangeHistoryPage page = service.search(search);

        ArgumentCaptor<SystemChangeHistorySearchVO> captor = ArgumentCaptor.forClass(SystemChangeHistorySearchVO.class);
        verify(dao).selectList(captor.capture());
        assertThat(captor.getValue().getSize()).isEqualTo(50);
        assertThat(captor.getValue().getOffset()).isEqualTo(100);
        assertThat(page.getItems().get(0).getDocTypeNm()).isEqualTo("수주");
        assertThat(page.getItems().get(1).getDocTypeNm()).isEqualTo("LEGACY_DOC");
    }

    @Test
    void searchByDocumentRequiresTenantDocTypeAndDocId() throws Exception {
        SystemChangeHistorySearchVO noTenant = new SystemChangeHistorySearchVO();
        noTenant.setDocType("SALES_ORDER");
        noTenant.setDocId(1L);
        SystemChangeHistorySearchVO noDoc = new SystemChangeHistorySearchVO();
        noDoc.setTenantId(1L);

        assertThatThrownBy(() -> service.searchByDocument(noTenant)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.searchByDocument(noDoc)).isInstanceOf(IllegalArgumentException.class);
        verify(dao, never()).selectDocumentCount(any(SystemChangeHistorySearchVO.class));
    }

    @Test
    void searchByDocumentQueriesWithTenantDocTypeAndId() throws Exception {
        SystemChangeHistorySearchVO search = new SystemChangeHistorySearchVO();
        search.setTenantId(1L);
        search.setDocType("SALES_ORDER");
        search.setDocId(10L);
        when(dao.selectDocumentCount(any(SystemChangeHistorySearchVO.class))).thenReturn(1L);
        when(dao.selectDocumentList(any(SystemChangeHistorySearchVO.class)))
                .thenReturn(Collections.singletonList(row("SALES_ORDER")));

        ChangeHistoryPage page = service.searchByDocument(search);

        ArgumentCaptor<SystemChangeHistorySearchVO> captor = ArgumentCaptor.forClass(SystemChangeHistorySearchVO.class);
        verify(dao).selectDocumentList(captor.capture());
        assertThat(captor.getValue().getTenantId()).isEqualTo(1L);
        assertThat(captor.getValue().getDocType()).isEqualTo("SALES_ORDER");
        assertThat(captor.getValue().getDocId()).isEqualTo(10L);
        assertThat(page.getTotal()).isEqualTo(1L);
        assertThat(page.getItems().get(0).getDocTypeNm()).isEqualTo("수주");
    }
}
