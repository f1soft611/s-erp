package egovframework.com.common.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.ObjectMapper;

import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.service.CommonMailSendService;
import egovframework.com.common.service.CommonShareService;
import egovframework.com.common.service.CommonShareService.ShareMeta;
import egovframework.com.common.service.ShareAccessException;
import egovframework.com.common.service.ShareAccessException.Reason;
import egovframework.com.common.service.ShareRateLimiter;

class CommonSharePublicApiControllerTest {

    private CommonShareService shareService;
    private CommonMailSendService mailService;
    private ShareRateLimiter limiter;
    private CommonSharePublicApiController controller;
    private MockHttpServletRequest request;

    @BeforeEach
    void setUp() {
        shareService = mock(CommonShareService.class);
        mailService = mock(CommonMailSendService.class);
        limiter = new ShareRateLimiter(30, java.time.Clock.systemDefaultZone());
        controller = new CommonSharePublicApiController(new ResultVoHelper(), shareService, mailService, limiter,
                new ObjectMapper());
        request = new MockHttpServletRequest();
        request.setRemoteAddr("10.0.0.1");
        request.addHeader("User-Agent", "ua");
    }

    private CommonSharePublicApiController.VerifyRequest verifyRequest(String code) {
        CommonSharePublicApiController.VerifyRequest req = new CommonSharePublicApiController.VerifyRequest();
        req.setCode(code);
        return req;
    }

    @Test
    void metaReturnsOnlyMetadataAndNoStoreHeader() throws Exception {
        when(shareService.findMeta(eq("tok"), any(), any()))
                .thenReturn(new ShareMeta("SALES_STATEMENT", "거래명세서", true));

        ResponseEntity<ResultVO> response = controller.meta("tok", request);

        assertThat(response.getHeaders().getCacheControl()).contains("no-store");
        assertThat(response.getBody().getResult()).containsEntry("available", true)
                .containsEntry("docType", "SALES_STATEMENT").doesNotContainKey("payload");
    }

    @Test
    void verifyReturnsPayloadOnSuccess() throws Exception {
        when(shareService.verify(eq("tok"), eq("ABCD2345"), any(), any())).thenReturn("{\"a\":1}");

        ResponseEntity<ResultVO> response = controller.verify("tok", verifyRequest("ABCD2345"), request);

        assertThat(response.getHeaders().getCacheControl()).contains("no-store");
        assertThat(response.getBody().getResult().get("payload").toString()).contains("\"a\"");
    }

    @Test
    void verifyFailureReturnsOnlyTheReasonWithNoStore() throws Exception {
        for (Reason reason : Reason.values()) {
            when(shareService.verify(eq("tok"), any(), any(), any())).thenThrow(new ShareAccessException(reason));
            ResponseEntity<ResultVO> response = controller.verify("tok", verifyRequest("X"), request);
            assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
            assertThat(response.getHeaders().getCacheControl()).contains("no-store");
            assertThat(response.getBody().getResult()).containsOnlyKeys("reason")
                    .containsEntry("reason", reason.name());
        }
    }

    @Test
    void unavailableMetaDoesNotExposeDocumentDetails() throws Exception {
        when(shareService.findMeta(eq("tok"), any(), any()))
                .thenReturn(new ShareMeta(null, null, false, "CANCELED"));
        ResponseEntity<ResultVO> response = controller.meta("tok", request);
        assertThat(response.getHeaders().getCacheControl()).contains("no-store");
        assertThat(response.getBody().getResult()).containsEntry("status", "CANCELED")
                .containsEntry("available", false).containsEntry("docTitle", null)
                .containsEntry("docType", null).doesNotContainKey("payload");
    }

    @Test
    void requestsAreThrottledPerIp() throws Exception {
        when(shareService.findMeta(eq("tok"), any(), any())).thenReturn(new ShareMeta(null, null, false));
        for (int i = 0; i < 30; i++) {
            controller.meta("tok", request);
        }
        assertThat(catchThrowable(() -> controller.meta("tok", request)))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
    }

    @Test
    void pixelReturnsSameGifForKnownAndUnknownTokens() throws Exception {
        when(mailService.recordPixelOpen("known")).thenReturn(true);
        when(mailService.recordPixelOpen("unknown")).thenReturn(false);

        ResponseEntity<byte[]> known = controller.track("known");
        ResponseEntity<byte[]> unknown = controller.track("unknown");

        assertThat(known.getBody()).isEqualTo(unknown.getBody());
        assertThat(known.getHeaders().getContentType().toString()).isEqualTo("image/gif");
        assertThat(known.getHeaders().getCacheControl()).contains("no-store");
        assertThat(known.getBody()[0]).isEqualTo((byte) 'G');
    }

    @Test
    void anUnreadableVerifyBodyFailsLikeAnyOtherFailure() {
        Throwable t = catchThrowable(() -> controller.unreadableBody());

        assertThat(t).isInstanceOfSatisfying(ResponseStatusException.class, e -> {
            assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
            assertThat(e.getReason()).isEqualTo(ShareAccessException.MESSAGE);
        });
    }

    @Test
    void printLogDelegatesToService() throws Exception {
        controller.printLog("tok", request);
        org.mockito.Mockito.verify(shareService).logPrint(eq("tok"), any(), any());
        verifyNoInteractions(mailService);
    }
}
