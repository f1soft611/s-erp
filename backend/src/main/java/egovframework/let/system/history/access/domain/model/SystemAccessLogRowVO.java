package egovframework.let.system.history.access.domain.model;

import java.io.Serializable;
import java.util.Date;

import lombok.Getter;
import lombok.Setter;

/**
 * 시스템 접속 이력 조회 행
 * @author S-ERP
 * @since 2026.11.30
 * @version 1.0
 */
@Getter
@Setter
public class SystemAccessLogRowVO implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long accessLogId;
    private Long tenantId;
    private String eventCd;
    private String loginCode;
    private String userNm;
    private String menuCode;
    private String menuNm;
    private String menuUrl;
    private String failReason;
    private String ip;
    private String userAgent;
    private Date occurredAt;
}
