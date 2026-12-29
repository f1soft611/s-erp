package egovframework.let.system.tenants.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 테넌트 DB 한 곳의 마이그레이션 결과. */
@Getter
@Setter
public class TenantMigrationResultVO {
    private Long tenantId;
    private boolean success;
    private String appliedVersion;
    private int pendingCount;
    private String message;
}
