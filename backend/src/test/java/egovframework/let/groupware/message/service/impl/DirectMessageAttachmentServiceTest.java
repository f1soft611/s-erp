package egovframework.let.groupware.message.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.Collections;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.domain.model.CommonFileVO;
import egovframework.com.common.service.CommonFileService;
import egovframework.let.groupware.message.domain.model.DirectMessageVO;
import egovframework.let.groupware.message.domain.repository.DirectMessageDAO;
import egovframework.let.groupware.notification.service.NotificationService;
import egovframework.let.groupware.realtime.RealtimePublisher;

class DirectMessageAttachmentServiceTest {

    private final DirectMessageDAO messageDAO = mock(DirectMessageDAO.class);
    private final NotificationService notificationService = mock(NotificationService.class);
    private final RealtimePublisher realtime = mock(RealtimePublisher.class);
    private final CommonFileService files = mock(CommonFileService.class);
    private final DirectMessageServiceImpl service =
            new DirectMessageServiceImpl(messageDAO, notificationService, realtime, files);

    @Test
    void sendsOneMessagePerFileUsingTheBaseFileNameAsContent() throws Exception {
        givenThread();
        CommonFileVO saved = file(7L, 102L, "DIRECT_MESSAGE");
        saved.setFileName("견적서.pdf");
        when(files.uploadFile(eq(4L), eq("DIRECT_MESSAGE"), eq(102L), any(MultipartFile.class), anyString()))
                .thenReturn(saved);

        DirectMessageVO result = service.replyWithAttachment(user(), 65L, upload("C:\\tmp\\견적서.pdf", 3));

        assertThat(result.getContent()).isEqualTo("견적서.pdf");
        assertThat(result.getAttachment().getFileId()).isEqualTo(7L);
        verify(messageDAO).insertMessage(argThat(params -> "견적서.pdf".equals(params.get("content"))
                && Long.valueOf(22L).equals(params.get("recipientUserId"))));
    }

    @Test
    void rejectsOversizedExecutableEmptyAndOverlongFiles() throws Exception {
        givenThread();
        assertStatus(() -> service.replyWithAttachment(user(), 65L, upload("a.pdf", 10 * 1024 * 1024 + 1)),
                HttpStatus.BAD_REQUEST);
        assertStatus(() -> service.replyWithAttachment(user(), 65L, upload("A.EXE", 3)), HttpStatus.BAD_REQUEST);
        assertStatus(() -> service.replyWithAttachment(user(), 65L, upload("a.pdf", 0)), HttpStatus.BAD_REQUEST);
        String longName = String.join("", Collections.nCopies(200, "a")) + ".txt";
        assertStatus(() -> service.replyWithAttachment(user(), 65L, upload(longName, 3)), HttpStatus.BAD_REQUEST);
        verify(messageDAO, never()).insertMessage(anyMap());
        verifyNoInteractions(files, notificationService);
    }

    @Test
    void refusesUploadToSomeoneElsesThread() throws Exception {
        assertStatus(() -> service.replyWithAttachment(user(), 65L, upload("a.pdf", 3)), HttpStatus.NOT_FOUND);
        verifyNoInteractions(files);
    }

    @Test
    void propagatesStorageFailureSoTheMessageRollsBack() throws Exception {
        givenThread();
        when(files.uploadFile(anyLong(), anyString(), anyLong(), any(MultipartFile.class), any()))
                .thenThrow(new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR));
        assertStatus(() -> service.replyWithAttachment(user(), 65L, upload("a.pdf", 3)),
                HttpStatus.INTERNAL_SERVER_ERROR);
    }

    @Test
    void attachesStoredFileToItsMessageWithoutStorageDetails() throws Exception {
        givenThread();
        DirectMessageVO message = new DirectMessageVO();
        message.setMessageId(102L);
        when(messageDAO.selectLatestMessageDate(anyMap())).thenReturn(LocalDate.of(2026, 12, 28));
        when(messageDAO.selectThreadMessages(anyMap())).thenReturn(Collections.singletonList(message));
        when(files.listFilesByOwnerIds(4L, "DIRECT_MESSAGE", Collections.singletonList(102L)))
                .thenReturn(Collections.singletonMap(102L,
                        Collections.singletonList(file(7L, 102L, "DIRECT_MESSAGE"))));

        DirectMessageVO loaded = service.getThread(user(), 65L, null).getResultList().get(0);

        assertThat(loaded.getAttachment().getFileId()).isEqualTo(7L);
        assertThat(loaded.getAttachment().getFileName()).isEqualTo("a.png");
    }

    @Test
    void downloadsOnlyWhenTheUserCanSeeTheMessage() throws Exception {
        when(files.findFile(4L, 7L)).thenReturn(file(7L, 102L, "DIRECT_MESSAGE"));
        MockHttpServletResponse response = new MockHttpServletResponse();
        when(messageDAO.selectThreadIdForMessage(anyMap())).thenReturn(null);

        assertStatus(() -> service.downloadAttachment(user(), 7L, response), HttpStatus.NOT_FOUND);
        verify(files, never()).downloadFile(anyLong(), anyString(), anyLong(), anyLong(), any());

        when(messageDAO.selectThreadIdForMessage(anyMap())).thenReturn(65L);
        service.downloadAttachment(user(), 7L, response);
        verify(files).downloadFile(4L, "DIRECT_MESSAGE", 102L, 7L, response);
    }

    @Test
    void doesNotServeFilesOwnedByOtherFeatures() throws Exception {
        when(files.findFile(4L, 7L)).thenReturn(file(7L, 102L, "APPROVAL"));
        when(messageDAO.selectThreadIdForMessage(anyMap())).thenReturn(65L);
        assertStatus(() -> service.downloadAttachment(user(), 7L, new MockHttpServletResponse()),
                HttpStatus.NOT_FOUND);
        verify(files, never()).downloadFile(anyLong(), anyString(), anyLong(), anyLong(), any());
    }

    private void givenThread() throws Exception {
        DirectMessageVO thread = new DirectMessageVO();
        thread.setOtherUserId(22L);
        when(messageDAO.selectThreadForParticipant(anyMap())).thenReturn(thread);
        when(messageDAO.insertMessage(anyMap())).thenReturn(102L);
        when(messageDAO.updateThreadUpdatedAt(anyMap())).thenReturn(1);
    }

    private static CommonFileVO file(Long fileId, Long ownerId, String ownerType) {
        CommonFileVO file = new CommonFileVO();
        file.setFileId(fileId);
        file.setOwnerId(ownerId);
        file.setOwnerType(ownerType);
        file.setFileName("a.png");
        file.setFileSize(3L);
        file.setMimeType("image/png");
        return file;
    }

    private static MockMultipartFile upload(String name, int size) {
        return new MockMultipartFile("file", name, "application/octet-stream", new byte[size]);
    }

    private static LoginVO user() {
        LoginVO user = new LoginVO();
        user.setTenantId(4L);
        user.setUniqId("11");
        user.setId("sender");
        return user;
    }

    private static void assertStatus(Call call, HttpStatus status) {
        assertThatThrownBy(call::run).isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus()).isEqualTo(status);
    }

    private interface Call {
        void run() throws Exception;
    }
}
