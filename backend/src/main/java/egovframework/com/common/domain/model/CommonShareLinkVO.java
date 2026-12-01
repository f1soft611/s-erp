package egovframework.com.common.domain.model;

import java.io.Serializable;
import java.util.Date;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "공통 문서 공유 링크 모델")
public class CommonShareLinkVO implements Serializable {
    private static final long serialVersionUID = 1L;

    private Long shareId;
    private Long tenantId;
    private String shareToken;
    private String codeHash;
    private String codeSalt;
    private String docType;
    private Long docRefId;
    private String docTitle;
    /** 공유 시점 내용 스냅샷(JSON 문자열). 목록 조회에는 포함하지 않는다. */
    private String payload;
    private Date expiresAt;
    private String canceledYn;
    private Date canceledAt;
    private String canceledBy;
    private int failCount;
    private Date lockedUntil;
    private String createdBy;
    private Date createdAt;
    /** 계산값: ACTIVE / EXPIRED / CANCELED */
    private String status;
}
