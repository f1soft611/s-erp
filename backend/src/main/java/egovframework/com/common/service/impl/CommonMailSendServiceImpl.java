package egovframework.com.common.service.impl;

import egovframework.let.system.tenants.routing.TenantLinkToken;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.regex.Pattern;

import javax.mail.internet.MimeMessage;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import egovframework.com.common.domain.model.CommonMailLogVO;
import egovframework.com.common.domain.model.CommonShareLinkVO;
import egovframework.com.common.domain.repository.CommonMailLogDAO;
import egovframework.com.common.service.CommonMailSendService;
import egovframework.com.common.service.CommonShareService;
import egovframework.com.common.service.DuplicateMailException;
import egovframework.com.common.service.MailTemplate;
import egovframework.com.common.service.ShareCredentialGenerator;

@Service("commonMailSendService")
public class CommonMailSendServiceImpl implements CommonMailSendService {

    private static final Pattern EMAIL = Pattern.compile("^[^\\s@<>\"',;]+@[^\\s@<>\"',;]+\\.[^\\s@<>\"',;]+$");
    private static final Pattern CONTROL = Pattern.compile("[\\p{Cntrl}]");
    private static final int MAX_FAIL_REASON = 150;
    private static final int DUPLICATE_WINDOW_MINUTES = 2;

    private final CommonShareService shareService;
    private final CommonMailLogDAO mailLogDAO;
    private final JavaMailSender mailSender;
    private final ShareCredentialGenerator generator;
    private final String fromAddress;
    private final String publicBaseUrl;
    private final String apiBaseUrl;

    @Autowired
    public CommonMailSendServiceImpl(CommonShareService shareService, CommonMailLogDAO mailLogDAO,
            JavaMailSender mailSender, ShareCredentialGenerator generator,
            @Value("${mail.from.address:no-reply@f1soft.co.kr}") String fromAddress,
            @Value("${common.share.public-base-url:}") String publicBaseUrl,
            @Value("${common.share.api-base-url:}") String apiBaseUrl) {
        this.shareService = shareService;
        this.mailLogDAO = mailLogDAO;
        this.mailSender = mailSender;
        this.generator = generator;
        this.fromAddress = fromAddress;
        this.publicBaseUrl = trimSlash(publicBaseUrl);
        this.apiBaseUrl = trimSlash(apiBaseUrl);
    }

    @Override
    public MailSendResult sendShareMail(Long tenantId, String userId, Long shareId, String code,
            String recipientName, String recipientEmail) throws Exception {
        String name = recipientName == null ? "" : recipientName.trim();
        String email = recipientEmail == null ? "" : recipientEmail.trim();
        validateRecipient(name, email);
        if (publicBaseUrl.isEmpty()) {
            throw new IllegalStateException("공개 링크 주소가 설정되지 않아 메일을 보낼 수 없습니다. 관리자에게 문의해 주세요.");
        }
        CommonShareLinkVO share = shareService.requireOwnedShareWithCode(tenantId, userId, shareId, code);

        // 같은 공유를 같은 수신자에게 방금 보냈다면(두 탭, 요청 재전송) 다시 보내지 않는다. 실패한 발송은 막지 않는다.
        if (mailLogDAO.countRecentMails(shareId, email, DUPLICATE_WINDOW_MINUTES) > 0) {
            throw new DuplicateMailException();
        }

        String subject = "[" + stripControl(share.getDocTitle()) + "] 문서가 공유되었습니다";
        CommonMailLogVO log = new CommonMailLogVO();
        log.setTenantId(tenantId);
        log.setMailTypeCd(MAIL_TYPE_DOCUMENT_SHARE);
        log.setShareId(shareId);
        log.setRecipientName(name.isEmpty() ? null : name);
        log.setRecipientEmail(email);
        log.setSubject(subject);
        log.setTrackToken(TenantLinkToken.mark(tenantId, generator.newToken()));
        log.setCreatedBy(userId);
        Long mailId = mailLogDAO.insertMailLog(log);

        try {
            MailTemplate template = shareMailContent(share, name, code.trim(), log.getTrackToken());
            send(email, subject, template);
            mailLogDAO.updateMailStatus(mailId, "SENT", null, new Date());
            return new MailSendResult(mailId, "SENT", null);
        } catch (Exception e) {
            String reason = "메일 발송에 실패했습니다(" + e.getClass().getSimpleName() + ")";
            if (reason.length() > MAX_FAIL_REASON) {
                reason = reason.substring(0, MAX_FAIL_REASON);
            }
            mailLogDAO.updateMailStatus(mailId, "FAILED", reason, null);
            return new MailSendResult(mailId, "FAILED", reason);
        }
    }

    @Override
    public boolean recordPixelOpen(String trackToken) throws Exception {
        return trackToken != null && !trackToken.isEmpty() && mailLogDAO.markPixelOpen(trackToken);
    }

    /** 문서 공유 메일에만 해당하는 내용. 레이아웃은 공통 MailTemplate이 맡는다. */
    private MailTemplate shareMailContent(CommonShareLinkVO share, String recipientName, String code,
            String trackToken) {
        String link = publicBaseUrl + "/s/" + share.getShareToken();
        String expires = new SimpleDateFormat("yyyy-MM-dd HH:mm").format(share.getExpiresAt());
        return MailTemplate.create("DOCUMENT SHARE", share.getDocTitle())
                .paragraph(recipientName.isEmpty() ? "안녕하세요." : recipientName + " 님, 안녕하세요.")
                .paragraph("문서가 공유되었습니다. 아래 버튼을 눌러 접근 코드를 입력하면 문서를 확인하고 인쇄할 수 있습니다.")
                .codeBox("접근 코드", code)
                .button("문서 확인하기", link)
                .note("유효기간 " + expires + " 까지", "접근 코드를 다른 사람에게 알려 주지 마세요.")
                .footer("이 메일은 발신 전용입니다. 문서와 관련한 문의는 보내신 담당자에게 해 주세요.")
                .trackingPixel(apiBaseUrl + "/api/public/mail-track/" + trackToken + ".gif");
    }

    /** 공통 레이아웃의 HTML 본문과 텍스트 대체 본문을 한 메일(multipart/alternative)로 보낸다. */
    private void send(String to, String subject, MailTemplate template) throws Exception {
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
        helper.setFrom(fromAddress);
        helper.setTo(to);
        helper.setSubject(subject);
        helper.setText(template.plainText(), template.html());
        mailSender.send(message);
    }

    private void validateRecipient(String name, String email) {
        if (email.isEmpty() || email.length() > 254 || CONTROL.matcher(email).find()
                || !EMAIL.matcher(email).matches()) {
            throw new IllegalArgumentException("받는 사람 메일 주소가 올바르지 않습니다.");
        }
        if (name.length() > 150 || CONTROL.matcher(name).find()) {
            throw new IllegalArgumentException("받는 사람 이름이 올바르지 않습니다.");
        }
    }

    private String stripControl(String value) {
        return value == null ? "" : CONTROL.matcher(value).replaceAll(" ");
    }

    private static String trimSlash(String value) {
        String v = value == null ? "" : value.trim();
        while (v.endsWith("/")) {
            v = v.substring(0, v.length() - 1);
        }
        return v;
    }
}
