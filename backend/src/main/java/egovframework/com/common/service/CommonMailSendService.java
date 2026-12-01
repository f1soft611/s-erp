package egovframework.com.common.service;

public interface CommonMailSendService {

    String MAIL_TYPE_DOCUMENT_SHARE = "DOCUMENT_SHARE";

    class MailSendResult {
        private final Long mailId;
        private final String statusCd;
        private final String failReason;

        public MailSendResult(Long mailId, String statusCd, String failReason) {
            this.mailId = mailId;
            this.statusCd = statusCd;
            this.failReason = failReason;
        }

        public Long getMailId() { return mailId; }
        public String getStatusCd() { return statusCd; }
        public String getFailReason() { return failReason; }
    }

    /**
     * 같은 링크·코드로 공유 메일을 보내고 이력을 남긴다. 입력이 잘못되면 IllegalArgumentException(발송·이력 없음),
     * SMTP 실패는 예외 없이 FAILED 결과로 돌려준다.
     */
    MailSendResult sendShareMail(Long tenantId, String userId, Long shareId, String code, String recipientName,
            String recipientEmail) throws Exception;

    /** 트래킹 픽셀 최초 로드면 true. */
    boolean recordPixelOpen(String trackToken) throws Exception;
}
