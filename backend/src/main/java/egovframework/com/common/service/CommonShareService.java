package egovframework.com.common.service;

import java.util.Date;
import java.util.List;

import egovframework.com.common.domain.model.CommonShareLinkVO;

public interface CommonShareService {

    /** 허용하는 문서 종류. 문서를 추가할 때 여기에 상수를 더한다. */
    String DOC_TYPE_SALES_STATEMENT = "SALES_STATEMENT";
    String DOC_TYPE_PURCHASE_ORDER = "PURCHASE_ORDER";

    class CreatedShare {
        private final Long shareId;
        private final String token;
        private final String code;
        private final Date expiresAt;

        public CreatedShare(Long shareId, String token, String code, Date expiresAt) {
            this.shareId = shareId;
            this.token = token;
            this.code = code;
            this.expiresAt = expiresAt;
        }

        public Long getShareId() { return shareId; }
        public String getToken() { return token; }
        public String getCode() { return code; }
        public Date getExpiresAt() { return expiresAt; }
    }

    class ShareMeta {
        private final String docType;
        private final String docTitle;
        private final boolean available;
        private final String status;

        public ShareMeta(String docType, String docTitle, boolean available) {
            this(docType, docTitle, available, null);
        }

        public ShareMeta(String docType, String docTitle, boolean available, String status) {
            this.docType = docType;
            this.docTitle = docTitle;
            this.available = available;
            this.status = status;
        }

        public String getDocType() { return docType; }
        public String getDocTitle() { return docTitle; }
        public boolean isAvailable() { return available; }
        public String getStatus() { return status; }
    }

    CreatedShare create(Long tenantId, String userId, String docType, Long docRefId, String docTitle,
            String payloadJson) throws Exception;

    void cancel(Long tenantId, String userId, Long shareId) throws Exception;

    List<CommonShareLinkVO> listByDocument(Long tenantId, String docType, Long docRefId) throws Exception;

    /** 생성자 본인의 활성 공유이고 코드가 맞을 때만 돌려준다. 아니면 AccessDenied/IllegalArgument. */
    CommonShareLinkVO requireOwnedShareWithCode(Long tenantId, String userId, Long shareId, String code)
            throws Exception;

    ShareMeta findMeta(String token, String ip, String userAgent) throws Exception;

    /** 코드가 맞으면 payload(JSON)를 돌려주고 실패 시 사유별 ShareAccessException을 던진다. */
    String verify(String token, String code, String ip, String userAgent) throws Exception;

    void logPrint(String token, String ip, String userAgent) throws Exception;
}
