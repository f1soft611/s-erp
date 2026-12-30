package egovframework.let.system.history.change.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ChangeDocGroupwareTest {

    @Test
    void groupwareDocumentsAreRegisteredWithTheirModuleLabelAndReadMenu() {
        assertThat(ChangeDoc.APPROVAL_DOCUMENT.getModuleCd()).isEqualTo("GROUPWARE");
        assertThat(ChangeDoc.APPROVAL_DOCUMENT.getLabel()).isEqualTo("전자결재 문서");
        assertThat(ChangeDoc.APPROVAL_DOCUMENT.getReadMenuPath()).isEqualTo("/groupware/doc/write");
        assertThat(ChangeDoc.NOTICE.getModuleCd()).isEqualTo("GROUPWARE");
        assertThat(ChangeDoc.NOTICE.getLabel()).isEqualTo("공지사항");
        assertThat(ChangeDoc.NOTICE.getReadMenuPath()).isEqualTo("/groupware/community/notice");
        assertThat(ChangeDoc.BOARD_ARCHIVE.getModuleCd()).isEqualTo("GROUPWARE");
        assertThat(ChangeDoc.BOARD_ARCHIVE.getLabel()).isEqualTo("자료실");
        assertThat(ChangeDoc.BOARD_ARCHIVE.getReadMenuPath()).isEqualTo("/groupware/community/archive");
        assertThat(ChangeDoc.WORKSPACE_POST.getModuleCd()).isEqualTo("GROUPWARE");
        assertThat(ChangeDoc.WORKSPACE_POST.getLabel()).isEqualTo("Works 글");
        assertThat(ChangeDoc.WORKSPACE_POST.getReadMenuPath()).isEqualTo("/groupware/community/workspace");
    }

    @Test
    void groupwareDocumentsResolveByStoredName() {
        assertThat(ChangeDoc.fromName("WORKSPACE_POST")).isSameAs(ChangeDoc.WORKSPACE_POST);
        assertThat(ChangeDoc.fromName("BOARD_ARCHIVE")).isSameAs(ChangeDoc.BOARD_ARCHIVE);
    }
}
