package egovframework.let.system.tenants.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import egovframework.let.system.tenants.domain.model.TenantCreateRequestVO;

/**
 * scripts/smoke-tenant-routing.sh 가 일회용 중앙 DB를 만들 때만 실행한다.
 * 생성 코드로 플랫폼 테넌트(1)와 계정 2개를 넣는다(실행 뒤 DB 이름을 s-erp_central 로 바꾼다).
 */
@EnabledIfEnvironmentVariable(named = "SERP_SMOKE_SEED_URL", matches = "jdbc:postgresql://127\\.0\\.0\\.1:.*")
class TenantSmokeSeedDbTest {

    @Test
    void seedThePlatformTenant() throws Exception {
        TenantCreateRequestVO request = TenantCreateRequestValidatorTest.request();
        request.getCompany().setBusinessNo("000-00-00000");
        request = TenantCreateRequestValidator.validate(request);
        TenantDbProvisioner provisioner = new TenantDbProvisioner(System.getenv("SERP_SMOKE_SEED_URL"), "spike", "");
        provisioner.migrateSchema(request.dbName());
        provisioner.upsertTenant(request.dbName(), 1L, request);
        provisioner.migrateSeed(request.dbName());
        provisioner.upsertAccounts(request.dbName(), 1L, "platform-test-only", request.getAdmin(), "Temp-Passw0rd");
    }
}
