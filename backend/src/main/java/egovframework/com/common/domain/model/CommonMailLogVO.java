package egovframework.com.common.domain.model;

import java.io.Serializable;
import java.util.Date;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "메일 발송 이력 모델")
public class CommonMailLogVO implements Serializable {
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
    private String trackToken;
    private Date openedEstAt;
    private String createdBy;
    private Date createdAt;
}
