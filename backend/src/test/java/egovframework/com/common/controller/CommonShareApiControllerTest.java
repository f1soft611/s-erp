package egovframework.com.common.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import java.util.Collections;
import java.util.Date;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.ObjectMapper;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.service.CommonMailSendService;
import egovframework.com.common.service.CommonMailSendService.MailSendResult;
import egovframework.com.common.service.CommonShareService;
import egovframework.com.common.service.CommonShareService.CreatedShare;
import egovframework.com.common.service.DuplicateMailException;
import egovframework.com.common.service.ShareConflictException;
import egovframework.com.common.service.ShareUnavailableException;
import egovframework.com.common.service.ShareDocumentProvider;
import egovframework.com.common.service.ShareDocumentProvider.SharedDocument;

class CommonShareApiControllerTest {

    private CommonShareService shareService;
    private CommonMailSendService mailService;
    private ShareDocumentProvider provider;
    private CommonShareApiController controller;
    private LoginVO user;

    @BeforeEach
    void setUp() {
        shareService = mock(CommonShareService.class);
        mailService = mock(CommonMailSendService.class);
        provider = mock(ShareDocumentProvider.class);
        when(provider.docType()).thenReturn("SALES_STATEMENT");
        controller = new CommonShareApiController(new ResultVoHelper(), shareService, mailService,
                Collections.singletonList(provider), new ObjectMapper(), "https://erp.example.com/");
        user = new LoginVO();
        user.setTenantId(1L);
        user.setId("user1");
    }

    private CommonShareApiController.CreateShareRequest createRequest() {
        CommonShareApiController.CreateShareRequest req = new CommonShareApiController.CreateShareRequest();
        req.setDocType("SALES_STATEMENT");
        req.setDocRefId(10L);
        return req;
    }

    @Test
    void everyEndpointRejectsUnauthenticatedUsers() {
        assertThatThrownBy(() -> controller.createShare(createRequest(), null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
        assertThatThrownBy(() -> controller.cancel(1L, null)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> controller.list("SALES_STATEMENT", 1L, null))
                .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> controller.sendMail(1L, new CommonShareApiController.SendMailRequest(), null))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(shareService, mailService);
        verify(provider).docType();
        verifyNoMoreInteractions(provider);
    }

    @Test
    void createShareStoresTheServerBuiltSnapshotNotAnythingTheClientSent() throws Exception {
        when(provider.load(eq(user), eq(10L), any()))
                .thenReturn(new SharedDocument("거래명세서 TS-1", Collections.singletonMap("item", "서버 내용")));
        when(shareService.create(eq(1L), eq("user1"), eq("SALES_STATEMENT"), eq(10L), eq("거래명세서 TS-1"), any()))
                .thenReturn(new CreatedShare(5L, "tok123", "ABCD2345", new Date(0)));

        ResultVO result = controller.createShare(createRequest(), user);

        assertThat(result.getResult().get("url")).isEqualTo("https://erp.example.com/share/tok123");
        assertThat(result.getResult().get("code")).isEqualTo("ABCD2345");
        assertThat(result.getResult().get("shareId")).isEqualTo(5L);
        verify(shareService).create(eq(1L), eq("user1"), eq("SALES_STATEMENT"), eq(10L), eq("거래명세서 TS-1"),
                argThat(json -> json.contains("서버 내용")));
    }

    @Test
    void createShareRejectsAnUnknownDocTypeWith400() {
        CommonShareApiController.CreateShareRequest req = createRequest();
        req.setDocType("UNKNOWN");

        assertThatThrownBy(() -> controller.createShare(req, user))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        verifyNoInteractions(shareService);
    }

    @Test
    void createShareMapsProviderFailuresToTheirStatuses() throws Exception {
        doThrow(new AccessDeniedException("권한 없음")).when(provider).load(any(), any(), any());
        assertThatThrownBy(() -> controller.createShare(createRequest(), user))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

        doThrow(new IllegalArgumentException("옵션 오류")).when(provider).load(any(), any(), any());
        assertThatThrownBy(() -> controller.createShare(createRequest(), user))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "없음")).when(provider).load(any(), any(), any());
        assertThatThrownBy(() -> controller.createShare(createRequest(), user))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
        verifyNoInteractions(shareService);
    }

    @Test
    void createShareReturns409WithTheCancelFirstMessageWhenAnActiveShareExists() throws Exception {
        when(provider.load(eq(user), eq(10L), any()))
                .thenReturn(new SharedDocument("거래명세서 TS-1", Collections.singletonMap("item", "내용")));
        when(shareService.create(any(), any(), any(), any(), any(), any())).thenThrow(new ShareConflictException());

        assertThatThrownBy(() -> controller.createShare(createRequest(), user))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(e.getReason()).contains("취소한 뒤");
                });
    }

    @Test
    void createShareReturns503WithoutCreatingAnythingWhenThePublicAddressIsNotConfigured() throws Exception {
        CommonShareApiController unconfigured = new CommonShareApiController(new ResultVoHelper(), shareService,
                mailService, Collections.singletonList(provider), new ObjectMapper(), "  ");

        assertThatThrownBy(() -> unconfigured.createShare(createRequest(), user))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(e.getReason()).contains("주소");
                });
        verifyNoInteractions(shareService);
    }

    @Test
    void sendMailMapsDuplicateUnavailableAndUnconfiguredToTheirStatuses() throws Exception {
        CommonShareApiController.SendMailRequest req = new CommonShareApiController.SendMailRequest();
        req.setRecipientEmail("a@example.com");
        req.setCode("ABCD2345");

        doThrow(new DuplicateMailException()).when(mailService).sendShareMail(any(), any(), any(), any(), any(), any());
        assertThatThrownBy(() -> controller.sendMail(7L, req, user)).isInstanceOfSatisfying(
                ResponseStatusException.class, e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        doThrow(new ShareUnavailableException()).when(mailService).sendShareMail(any(), any(), any(), any(), any(), any());
        assertThatThrownBy(() -> controller.sendMail(7L, req, user)).isInstanceOfSatisfying(
                ResponseStatusException.class, e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.GONE));

        doThrow(new IllegalStateException("공개 링크 주소가 설정되지 않았습니다.")).when(mailService)
                .sendShareMail(any(), any(), any(), any(), any(), any());
        assertThatThrownBy(() -> controller.sendMail(7L, req, user)).isInstanceOfSatisfying(
                ResponseStatusException.class, e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }

    @Test
    void cancelByOtherUserMapsTo403() throws Exception {
        doThrow(new AccessDeniedException("x")).when(shareService).cancel(1L, "user1", 7L);

        assertThatThrownBy(() -> controller.cancel(7L, user))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void sendMailReturnsStatusAndFailureReasonAndRejectsBadInputWith400() throws Exception {
        CommonShareApiController.SendMailRequest req = new CommonShareApiController.SendMailRequest();
        req.setRecipientName("세상종합상사");
        req.setRecipientEmail("a@example.com");
        req.setCode("ABCD2345");
        when(mailService.sendShareMail(1L, "user1", 7L, "ABCD2345", "세상종합상사", "a@example.com"))
                .thenReturn(new MailSendResult(9L, "FAILED", "메일 발송에 실패했습니다(X)"));

        ResultVO result = controller.sendMail(7L, req, user);
        assertThat(result.getResult().get("statusCd")).isEqualTo("FAILED");
        assertThat(result.getResult().get("failReason")).isEqualTo("메일 발송에 실패했습니다(X)");

        when(mailService.sendShareMail(any(), any(), any(), any(), any(), eq("bad")))
                .thenThrow(new IllegalArgumentException("메일 주소"));
        req.setRecipientEmail("bad");
        assertThatThrownBy(() -> controller.sendMail(7L, req, user))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }
}
