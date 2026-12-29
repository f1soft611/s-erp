package egovframework.let.system.tenants.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.system.tenants.domain.model.SystemTenantDbVO;
import egovframework.let.system.tenants.domain.model.TenantMigrationResultVO;
import egovframework.let.system.tenants.domain.repository.SystemTenantDbDAO;

class TenantMigrationServiceTest {

    private final SystemTenantDbDAO dao = mock(SystemTenantDbDAO.class);
    private final TenantDbProvisioner provisioner = mock(TenantDbProvisioner.class);
    private final TenantMigrationFiles files = new TenantMigrationFiles(java.util.Arrays.asList(1, 2, 3, 4));
    private final TenantMigrationService service = new TenantMigrationService(dao, provisioner, files);

    private SystemTenantDbVO row(String dbName, String status) {
        SystemTenantDbVO row = new SystemTenantDbVO();
        row.setTenantId(7L);
        row.setDbName(dbName);
        row.setDbStatus(status);
        row.setAppliedVersion("2");
        when(dao.selectTenantDb(7L)).thenReturn(row);
        return row;
    }

    @Test
    void pendingCountsTheScriptsNewerThanTheAppliedVersion() {
        assertThat(files.pendingCount("2")).isEqualTo(2);
        assertThat(files.pendingCount("4")).isZero();
        assertThat(files.pendingCount(null)).isZero();
        assertThat(new TenantMigrationFiles().pendingCount("0")).isGreaterThanOrEqualTo(2);
    }

    @Test
    void recordsTheVersionReachedAfterApplying() throws Exception {
        row("serp_t1111111111", "NORMAL");
        when(provisioner.currentVersion("serp_t1111111111")).thenReturn("4");

        TenantMigrationResultVO result = service.migrate(7L);

        verify(provisioner).migrate("serp_t1111111111");
        verify(dao).updateAppliedVersion(7L, "4");
        assertThat(result.isSuccess()).isTrue();
        assertThat(result.getAppliedVersion()).isEqualTo("4");
        assertThat(result.getPendingCount()).isZero();
    }

    @Test
    void reportsTheFailedScriptAndKeepsTheVersionReached() throws Exception {
        row("serp_t1111111111", "NORMAL");
        doThrow(new IllegalStateException("jdbc:postgresql://secret-host")).when(provisioner).migrate(anyString());
        when(provisioner.currentVersion("serp_t1111111111")).thenReturn("3");

        TenantMigrationResultVO result = service.migrate(7L);

        verify(dao).updateAppliedVersion(7L, "3");
        assertThat(result.isSuccess()).isFalse();
        assertThat(result.getPendingCount()).isEqualTo(1);
        assertThat(result.getMessage()).contains("V4").doesNotContain("secret-host");
    }

    private String failureMessage(Exception cause) throws Exception {
        row("serp_t1111111111", "NORMAL");
        doThrow(cause instanceof RuntimeException ? (RuntimeException) cause : new RuntimeException(cause))
                .when(provisioner).migrate(anyString());
        when(provisioner.currentVersion("serp_t1111111111")).thenReturn("2");
        return service.migrate(7L).getMessage();
    }

    @Test
    void namesTheReasonWhenTheScriptsDoNotMatchOrTheTableIsBusy() throws Exception {
        assertThat(failureMessage(new org.flywaydb.core.api.FlywayException("Validate failed: resolved migration")))
                .contains("적용 이력과 배포 파일");
        assertThat(failureMessage(new java.sql.SQLException("canceling statement", "55P03"))).contains("사용 중");
        assertThat(failureMessage(new org.flywaydb.core.api.FlywayException(
                "Number of retries exceeded while attempting to acquire PostgreSQL advisory lock"))).contains("적용 중");
    }

    @Test
    void aVersionThatCannotBeReadIsReportedWithoutOverwritingTheRecord() throws Exception {
        row("serp_t1111111111", "NORMAL");
        when(provisioner.currentVersion("serp_t1111111111")).thenThrow(new java.sql.SQLException("down", "08001"));

        TenantMigrationResultVO result = service.migrate(7L);

        assertThat(result.isSuccess()).isFalse();
        assertThat(result.getAppliedVersion()).isEqualTo("2");
        assertThat(result.getMessage()).contains("확인하지 못했습니다");
        verify(dao, never()).updateAppliedVersion(org.mockito.ArgumentMatchers.anyLong(), anyString());
    }

    @Test
    void theCentralDatabaseIsRefusedEvenIfItsNameLooksLikeATenant() throws Exception {
        row("serp_t1111111111", "NORMAL").setCentral(true);

        assertThatThrownBy(() -> service.migrate(7L)).hasMessageContaining("409");
        verify(provisioner, never()).migrate(anyString());
    }

    @Test
    void onlyAFinishedTenantDatabaseCanBeMigrated() throws Exception {
        assertThatThrownBy(() -> service.migrate(8L)).isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("404");
        row("s-erp_central", "NORMAL");
        assertThatThrownBy(() -> service.migrate(7L)).hasMessageContaining("409");
        row("serp_t1111111111", "FAILED");
        assertThatThrownBy(() -> service.migrate(7L)).hasMessageContaining("409");
        verify(provisioner, never()).migrate(anyString());
    }
}
