package egovframework.let.system.history.access.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

/**
 * 시스템 접속 이력 기록 VO (비밀번호·토큰 필드 없음)
 * @author S-ERP
 * @since 2026.11.30
 * @version 1.0
 */
@Getter
@Setter
public class SystemAccessLogVO implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long tenantId;
    private String eventCd;
    private Long loginAccountId;
    private String loginCode;
    private String userNm;
    private String menuCode;
    private String menuNm;
    private String menuUrl;
    private String failReason;
    private String ip;
    private String userAgent;
}
