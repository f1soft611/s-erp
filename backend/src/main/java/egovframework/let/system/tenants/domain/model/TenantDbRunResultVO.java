package egovframework.let.system.tenants.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 생성·재시도 결과. 임시 비밀번호는 성공 응답에 한 번만 담고 저장하지 않는다. */
@Getter
@Setter
public class TenantDbRunResultVO {
    private Long tenantId;
    private String dbStatus;
    private String failedStep;
    private String message;
    private String loginId;
    private String temporaryPassword;
}
