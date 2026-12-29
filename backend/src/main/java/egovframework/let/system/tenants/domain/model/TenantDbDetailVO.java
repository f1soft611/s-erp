package egovframework.let.system.tenants.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 재시도 화면에 쓰는 단건 정보. request 는 저장해 둔 입력값(성공 후에는 없다). */
@Getter
@Setter
public class TenantDbDetailVO {
    private Long tenantId;
    private String tenantCode;
    private String tenantName;
    private String dbName;
    private String dbStatus;
    private String failedStep;
    private TenantCreateRequestVO request;
}
