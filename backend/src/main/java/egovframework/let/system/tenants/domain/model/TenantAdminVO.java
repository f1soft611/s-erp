package egovframework.let.system.tenants.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 회사의 최초 관리자. 비밀번호는 받지 않는다. */
@Getter
@Setter
public class TenantAdminVO {
    private String adminName;
    private String adminEmail;
    private String loginId;
}
