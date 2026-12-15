package egovframework.let.groupware.shared.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

import org.junit.jupiter.api.Test;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator.DocType;

class GroupwareDocumentNoGeneratorImplTest {

    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-14T03:00:00Z"), ZoneId.of("Asia/Seoul"));

    private final IdSequenceService sequences = mock(IdSequenceService.class);
    private final GroupwareDocumentNoGeneratorImpl generator = new GroupwareDocumentNoGeneratorImpl(sequences, CLOCK);

    @Test
    void issuesNoticeNumberWithPrefixDateAndFourDigitSequence() throws Exception {
        when(sequences.nextValue("NOTICE_POST_NO", "7", "20261214")).thenReturn(3L);

        assertThat(generator.issue(DocType.NOTICE, 7L)).isEqualTo("NT-20261214-0003");
    }

    @Test
    void usesTheGeneratorKeyAndPrefixOfEachDocType() throws Exception {
        when(sequences.nextValue("ARCHIVE_POST_NO", "7", "20261214")).thenReturn(1L);
        when(sequences.nextValue("WORKSPACE_POST_NO", "7", "20261214")).thenReturn(12L);

        assertThat(generator.issue(DocType.ARCHIVE, 7L)).isEqualTo("AR-20261214-0001");
        assertThat(generator.issue(DocType.WORKSPACE, 7L)).isEqualTo("WS-20261214-0012");
        verify(sequences).nextValue("ARCHIVE_POST_NO", "7", "20261214");
        verify(sequences).nextValue("WORKSPACE_POST_NO", "7", "20261214");
    }

    @Test
    void doesNotTruncateSequencesOverFourDigits() throws Exception {
        when(sequences.nextValue("NOTICE_POST_NO", "7", "20261214")).thenReturn(12345L);

        assertThat(generator.issue(DocType.NOTICE, 7L)).isEqualTo("NT-20261214-12345");
    }
}
