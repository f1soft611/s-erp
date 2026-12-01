package egovframework.com.common.domain.model;

import java.io.Serializable;
import java.util.Date;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 메일 발송 이력 조회 행. 트래킹 토큰은 노출하지 않는다. */
@Getter
@Setter
@Schema(description = "메일 발송 이력 조회 모델")
public class CommonMailHistoryVO implements Serializable {
    private static final long serialVersionUID = 1L;

    private Long mailId;
    private Long tenantId;
    private String mailTypeCd;
    private Long shareId;
    private String recipientName;
    private String recipientEmail;
    private String subject;
    private String statusCd;
    private String failReason;
    private Date sentAt;
    private Date openedEstAt;
    /** 발송 이후 공유 링크 최초 접속 시각(확실한 수신 근거) */
    private Date linkOpenedAt;
    private String createdBy;
    private Date createdAt;
    /** 계산값: LINK_CONFIRMED / OPENED_ESTIMATED / UNCONFIRMED / FAILED */
    private String receiptStatus;
}
