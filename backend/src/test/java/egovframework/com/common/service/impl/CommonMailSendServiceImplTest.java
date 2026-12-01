package egovframework.com.common.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import javax.mail.internet.MimeMessage;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.security.access.AccessDeniedException;

import egovframework.com.common.domain.model.CommonMailLogVO;
import egovframework.com.common.domain.repository.CommonMailLogDAO;
import egovframework.com.common.service.CommonMailSendService.MailSendResult;
import egovframework.com.common.service.CommonShareService.CreatedShare;
import egovframework.com.common.service.DuplicateMailException;
import egovframework.com.common.service.ShareCredentialGenerator;
import egovframework.com.common.service.ShareUnavailableException;

class CommonMailSendServiceImplTest {

    static class FakeMailDao extends CommonMailLogDAO {
        final Map<Long, CommonMailLogVO> rows = new LinkedHashMap<Long, CommonMailLogVO>();
        long seq = 0;

        @Override
        public Long insertMailLog(CommonMailLogVO vo) {
            vo.setMailId(++seq);
            vo.setStatusCd("REQUESTED");
            rows.put(vo.getMailId(), vo);
            return vo.getMailId();
        }

        @Override
        public void updateMailStatus(Long mailId, String statusCd, String failReason, Date sentAt) {
            CommonMailLogVO vo = rows.get(mailId);
            vo.setStatusCd(statusCd);
            vo.setFailReason(failReason);
            vo.setSentAt(sentAt);
        }

        @Override
        public int countRecentMails(Long shareId, String recipientEmail, int minutes) {
            int count = 0;
            for (CommonMailLogVO vo : rows.values()) {
                if (shareId.equals(vo.getShareId()) && vo.getRecipientEmail().equalsIgnoreCase(recipientEmail)
                        && ("REQUESTED".equals(vo.getStatusCd()) || "SENT".equals(vo.getStatusCd()))) {
                    count++;
                }
            }
            return count;
        }

        @Override
        public boolean markPixelOpen(String trackToken) {
            for (CommonMailLogVO vo : rows.values()) {
                if (vo.getTrackToken().equals(trackToken) && vo.getOpenedEstAt() == null) {
                    vo.setOpenedEstAt(new Date());
                    return true;
                }
            }
            return false;
        }
    }

    static class FakeSender extends JavaMailSenderImpl {
        final List<MimeMessage> sent = new ArrayList<MimeMessage>();
        boolean fail;

        @Override
        public void send(MimeMessage message) {
            if (fail) {
                throw new MailSendException("smtp down password=secret");
            }
            sent.add(message);
        }
    }

    private CommonShareServiceImplTest.FakeDao shareDao;
    private FakeMailDao mailDao;
    private FakeSender sender;
    private CommonShareServiceImpl shareService;
    private CommonMailSendServiceImpl mailService;

    @BeforeEach
    void setUp() {
        shareDao = new CommonShareServiceImplTest.FakeDao();
        mailDao = new FakeMailDao();
        sender = new FakeSender();
        ShareCredentialGenerator generator = new ShareCredentialGenerator();
        shareService = new CommonShareServiceImpl(shareDao, generator, java.time.Clock.systemDefaultZone(), 7, 5, 10,
                1048576);
        mailService = new CommonMailSendServiceImpl(shareService, mailDao, sender, generator,
                "no-reply@example.com", "https://erp.example.com", "https://api.example.com");
    }

    private CreatedShare share() throws Exception {
        return shareService.create(1L, "user1", "SALES_STATEMENT", 10L, "거래명세서 TS-1", "{\"a\":1}");
    }

    /** 메시지의 모든 부분에서 지정한 형식(text/html, text/plain)의 본문을 모아 돌려준다. */
    private String bodyOf(MimeMessage message, String mimeType) throws Exception {
        StringBuilder out = new StringBuilder();
        message.saveChanges();
        collect(message, mimeType, out);
        return out.toString();
    }

    private void collect(javax.mail.Part part, String mimeType, StringBuilder out) throws Exception {
        if (part.isMimeType("multipart/*")) {
            javax.mail.Multipart multipart = (javax.mail.Multipart) part.getContent();
            for (int i = 0; i < multipart.getCount(); i++) {
                collect(multipart.getBodyPart(i), mimeType, out);
            }
        } else if (part.isMimeType(mimeType)) {
            out.append(part.getContent());
        }
    }

    private String bodyOf(MimeMessage message) throws Exception {
        return bodyOf(message, "text/html") + bodyOf(message, "text/plain");
    }

    @Test
    void successRecordsRequestedThenSentAndBodyHasLinkCodeButLogHasNoCode() throws Exception {
        CreatedShare created = share();
        MailSendResult result = mailService.sendShareMail(1L, "user1", created.getShareId(), created.getCode(),
                "세상종합상사", "buyer@example.com");

        assertThat(result.getStatusCd()).isEqualTo("SENT");
        CommonMailLogVO log = mailDao.rows.get(result.getMailId());
        assertThat(log.getStatusCd()).isEqualTo("SENT");
        assertThat(log.getSentAt()).isNotNull();
        assertThat(log.getRecipientEmail()).isEqualTo("buyer@example.com");
        assertThat(log.getMailTypeCd()).isEqualTo("DOCUMENT_SHARE");
        assertThat(log.getShareId()).isEqualTo(created.getShareId());
        assertThat(log.toString() + log.getSubject()).doesNotContain(created.getCode());

        String body = bodyOf(sender.sent.get(0));
        assertThat(body).contains("https://erp.example.com/share/" + created.getToken())
                .contains(created.getCode())
                .contains("https://api.example.com/api/public/mail-track/" + log.getTrackToken() + ".gif");
    }

    @Test
    void mailIsAStyledHtmlCardWithAButtonAndAPlainTextAlternative() throws Exception {
        CreatedShare created = shareService.create(1L, "user1", "SALES_STATEMENT", 10L,
                "거래명세서 <b>TS-1</b>", "{\"a\":1}");
        MailSendResult result = mailService.sendShareMail(1L, "user1", created.getShareId(), created.getCode(),
                "세상종합상사 <i>귀중</i>", "buyer@example.com");
        assertThat(result.getStatusCd()).isEqualTo("SENT");
        MimeMessage message = sender.sent.get(0);
        String html = bodyOf(message, "text/html");
        String plain = bodyOf(message, "text/plain");
        String link = "https://erp.example.com/share/" + created.getToken();

        assertThat(html).contains("<table").contains("role=\"presentation\"").contains("문서 확인하기")
                .contains("href=\"" + link + "\"").contains(created.getCode()).contains("유효기간")
                .contains("코드를 다른 사람에게");
        assertThat(html).contains("&lt;b&gt;TS-1&lt;/b&gt;").doesNotContain("<b>TS-1</b>")
                .contains("&lt;i&gt;귀중&lt;/i&gt;").doesNotContain("<i>귀중</i>");
        assertThat(plain).contains(link).contains(created.getCode()).contains("유효기간")
                .doesNotContain("<table").doesNotContain("<html").doesNotContain("mail-track");
    }

    @Test
    void smtpFailureIsRecordedAsFailedWithShortReasonAndDoesNotThrow() throws Exception {
        CreatedShare created = share();
        sender.fail = true;
        MailSendResult result = mailService.sendShareMail(1L, "user1", created.getShareId(), created.getCode(),
                "세상종합상사", "buyer@example.com");

        assertThat(result.getStatusCd()).isEqualTo("FAILED");
        CommonMailLogVO log = mailDao.rows.get(result.getMailId());
        assertThat(log.getStatusCd()).isEqualTo("FAILED");
        assertThat(log.getFailReason()).hasSizeLessThanOrEqualTo(150).doesNotContain("secret");
    }

    @Test
    void invalidRecipientOrHeaderInjectionIsRejectedWithoutSendingOrLogging() throws Exception {
        CreatedShare created = share();
        String[][] bad = {
            {"세상종합상사", "not-an-email"},
            {"세상종합상사", "a@example.com\r\nBcc: x@example.com"},
            {"이름\r\nBcc: x@example.com", "a@example.com"},
            {"세상종합상사", ""},
        };
        for (String[] b : bad) {
            assertThatThrownBy(() -> mailService.sendShareMail(1L, "user1", created.getShareId(), created.getCode(),
                    b[0], b[1])).isInstanceOf(IllegalArgumentException.class);
        }
        assertThat(sender.sent).isEmpty();
        assertThat(mailDao.rows).isEmpty();
    }

    @Test
    void wrongCodeOrOtherUsersShareIsRejected() throws Exception {
        CreatedShare created = share();
        assertThatThrownBy(() -> mailService.sendShareMail(1L, "user1", created.getShareId(), "WRONG234",
                "n", "a@example.com")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> mailService.sendShareMail(1L, "other", created.getShareId(), created.getCode(),
                "n", "a@example.com")).isInstanceOf(AccessDeniedException.class);
        assertThat(mailDao.rows).isEmpty();
    }

    @Test
    void aSecondSendToTheSameRecipientWithinTheWindowIsRejected() throws Exception {
        CreatedShare created = share();
        mailService.sendShareMail(1L, "user1", created.getShareId(), created.getCode(), "n", "a@example.com");

        assertThatThrownBy(() -> mailService.sendShareMail(1L, "user1", created.getShareId(), created.getCode(),
                "n", "A@Example.com")).isInstanceOf(DuplicateMailException.class).hasMessageContaining("잠시 후");
        assertThat(mailDao.rows).hasSize(1);
        assertThat(sender.sent).hasSize(1);
    }

    @Test
    void aFailedSendDoesNotBlockARetryAndAnotherRecipientIsNotBlocked() throws Exception {
        CreatedShare created = share();
        sender.fail = true;
        assertThat(mailService.sendShareMail(1L, "user1", created.getShareId(), created.getCode(), "n",
                "a@example.com").getStatusCd()).isEqualTo("FAILED");
        sender.fail = false;

        assertThat(mailService.sendShareMail(1L, "user1", created.getShareId(), created.getCode(), "n",
                "a@example.com").getStatusCd()).isEqualTo("SENT");
        assertThat(mailService.sendShareMail(1L, "user1", created.getShareId(), created.getCode(), "n",
                "b@example.com").getStatusCd()).isEqualTo("SENT");
        assertThat(mailDao.rows).hasSize(3);
    }

    @Test
    void sendingWithACanceledOrUnknownShareIsReportedAsUnavailable() throws Exception {
        CreatedShare created = share();
        shareService.cancel(1L, "user1", created.getShareId());

        assertThatThrownBy(() -> mailService.sendShareMail(1L, "user1", created.getShareId(), created.getCode(),
                "n", "a@example.com")).isInstanceOf(ShareUnavailableException.class);
        assertThatThrownBy(() -> mailService.sendShareMail(1L, "user1", 9999L, "ABCD2345", "n", "a@example.com"))
                .isInstanceOf(ShareUnavailableException.class);
        assertThat(mailDao.rows).isEmpty();
    }

    @Test
    void sendingFailsBeforeLoggingWhenThePublicAddressIsNotConfigured() throws Exception {
        CreatedShare created = share();
        CommonMailSendServiceImpl unconfigured = new CommonMailSendServiceImpl(shareService, mailDao, sender,
                new ShareCredentialGenerator(), "no-reply@example.com", " ", "https://api.example.com");

        assertThatThrownBy(() -> unconfigured.sendShareMail(1L, "user1", created.getShareId(), created.getCode(),
                "n", "a@example.com")).isInstanceOf(IllegalStateException.class).hasMessageContaining("주소");
        assertThat(mailDao.rows).isEmpty();
    }

    @Test
    void pixelOpenIsRecordedOnlyTheFirstTimeAndUnknownTokenIsFalse() throws Exception {
        CreatedShare created = share();
        MailSendResult result = mailService.sendShareMail(1L, "user1", created.getShareId(), created.getCode(), "n",
                "a@example.com");
        String token = mailDao.rows.get(result.getMailId()).getTrackToken();

        assertThat(mailService.recordPixelOpen(token)).isTrue();
        assertThat(mailService.recordPixelOpen(token)).isFalse();
        assertThat(mailService.recordPixelOpen("unknown")).isFalse();
    }
}
