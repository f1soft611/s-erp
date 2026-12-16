package egovframework.let.system.history.change.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import egovframework.com.common.domain.repository.CommonCommentDAO;
import egovframework.let.system.history.change.service.ChangeDoc;

class SystemCommentWriterTest {

    private final CommonCommentDAO dao = mock(CommonCommentDAO.class);
    private SystemCommentWriter writer;

    @BeforeEach
    void setUp() throws Exception {
        writer = new SystemCommentWriter(dao);
        when(dao.selectWriterNameByLoginCode(anyMap())).thenReturn("홍길동");
        when(dao.insertSystemComment(anyMap())).thenReturn(1L);
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> inserted() throws Exception {
        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(dao).insertSystemComment(captor.capture());
        return captor.getValue();
    }

    @Test
    void content_isEscapedAndFormatted() throws Exception {
        writer.record(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-2026-0001", "CREATE");

        Map<String, Object> p = inserted();
        assertThat(p.get("content")).isEqualTo("수주을(를) 등록했습니다. (번호: SO-2026-0001)");
        assertThat(p.get("tenantId")).isEqualTo(71L);
        assertThat(p.get("ownerType")).isEqualTo("SALES_ORDER");
        assertThat(p.get("ownerId")).isEqualTo(10L);
        assertThat(p.get("commentType")).isEqualTo("SYSTEM");
        assertThat(p.get("eventType")).isEqualTo("DOC_CREATED");
        assertThat(p.get("writerId")).isEqualTo("hong");
        assertThat(p.get("writerName")).isEqualTo("홍길동");
    }

    @Test
    void noticeAndWorkspaceLeaveSystemCommentsOnTheirOwnCommentOwners() throws Exception {
        writer.record(ChangeDoc.NOTICE, 71L, "hong", 42L, "NT-20261214-0001", "UPDATE");

        Map<String, Object> p = inserted();
        assertThat(p.get("ownerType")).isEqualTo("NOTICE");
        assertThat(p.get("content")).isEqualTo("공지사항을(를) 변경했습니다. (번호: NT-20261214-0001)");
    }

    @Test
    void workspacePostCommentsAreStoredUnderTheWorkspaceOwnerType() throws Exception {
        writer.record(ChangeDoc.WORKSPACE_POST, 71L, "hong", 5L, "WS-20261214-0001", "CREATE");

        Map<String, Object> p = inserted();
        assertThat(p.get("ownerType")).isEqualTo("WORKSPACE");
        assertThat(p.get("ownerId")).isEqualTo(5L);
        assertThat(p.get("eventType")).isEqualTo("DOC_CREATED");
    }

    @Test
    void approvalDocumentsAndArchiveKeepHistoryOnly() throws Exception {
        assertThat(writer.supports(ChangeDoc.APPROVAL_DOCUMENT)).isFalse();
        assertThat(writer.supports(ChangeDoc.BOARD_ARCHIVE)).isFalse();
        assertThat(writer.supports(ChangeDoc.NOTICE)).isTrue();
        assertThat(writer.supports(ChangeDoc.WORKSPACE_POST)).isTrue();
        writer.record(ChangeDoc.BOARD_ARCHIVE, 71L, "hong", 9L, "AR-1", "CREATE");
        org.mockito.Mockito.verifyNoInteractions(dao);
    }

    @Test
    void content_omitsNumberPhraseWhenDocNoMissing() throws Exception {
        writer.record(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "  ", "UPDATE");

        Map<String, Object> p = inserted();
        assertThat(p.get("content")).isEqualTo("수주을(를) 변경했습니다.");
        assertThat(p.get("eventType")).isEqualTo("DOC_UPDATED");
    }

    @Test
    void content_escapesHtmlAndMapsDelete() throws Exception {
        writer.record(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "<b>&\"X\"</b>", "DELETE");

        Map<String, Object> p = inserted();
        assertThat((String) p.get("content")).startsWith("수주을(를) 삭제했습니다. (번호: ")
                .doesNotContain("<b>").contains("&lt;b&gt;&amp;");
        assertThat(p.get("eventType")).isEqualTo("DOC_DELETED");
    }

    @Test
    void writerName_fallsBackToUserIdWhenLookupEmpty() throws Exception {
        when(dao.selectWriterNameByLoginCode(anyMap())).thenReturn(" ");

        writer.record(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", "CREATE");

        assertThat(inserted().get("writerName")).isEqualTo("hong");
    }

    @Test
    void supports_onlyRegisteredCommentOwners() {
        assertThat(writer.supports(ChangeDoc.SALES_ORDER)).isTrue();
        assertThat(writer.supports(null)).isFalse();
    }
}
