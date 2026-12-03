package egovframework.let.system.history.change.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ChangeDocWorkStandardTest {

    @Test
    void registersWorkStandardForItsExistingReadMenu() {
        ChangeDoc doc = ChangeDoc.fromName("WORK_STANDARD");
        assertThat(doc).isNotNull();
        assertThat(doc.getModuleCd()).isEqualTo("COMMON");
        assertThat(doc.getLabel()).isEqualTo("작업표준서");
        assertThat(doc.getReadMenuPath()).isEqualTo("/co/work-standard/work-standard-recipe");
    }
}
