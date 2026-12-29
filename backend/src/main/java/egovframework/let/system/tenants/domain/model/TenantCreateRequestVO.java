package egovframework.let.system.tenants.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 테넌트 DB 생성·재시도 요청. */
@Getter
@Setter
public class TenantCreateRequestVO {
    private TenantCompanyVO company;
    private TenantAdminVO admin;

    private String digits() {
        return company.getBusinessNo().replace("-", "");
    }

    /** 검증을 통과한 요청에서만 쓴다. */
    public String tenantCode() {
        return "T" + digits();
    }

    /** 검증을 통과한 요청에서만 쓴다. CREATE DATABASE 문에 들어가므로 영문 소문자·숫자·밑줄만 나온다. */
    public String dbName() {
        return "serp_t" + digits();
    }
}
