package egovframework.let.system.tenants.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 테넌트별 DB 정보 한 행. central 은 현재 접속한 중앙 DB를 가리키는지 여부다. */
@Getter
@Setter
public class SystemTenantDbVO {
    private Long tenantId;
    private String tenantCode;
    private String tenantName;
    private String dbName;
    private String dbStatus;
    private String appliedVersion;
    /** 아직 적용하지 않은 테넌트 SQL 수. 조회 뒤 계산한다. */
    private int pendingCount;
    private String useAt;
    private boolean central;
    /** 아래는 단건 조회에서만 채운다. */
    private String failedStep;
    private java.util.Date dbCreatedAt;
    @com.fasterxml.jackson.annotation.JsonIgnore
    private String registerPayload;
}
