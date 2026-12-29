package egovframework.let.system.tenants.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.sql.SQLException;
import java.util.Date;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.system.tenants.domain.model.SystemTenantDbVO;
import egovframework.let.system.tenants.domain.model.TenantCreateRequestVO;
import egovframework.let.system.tenants.domain.model.TenantDbRunResultVO;
import egovframework.let.system.tenants.domain.repository.SystemTenantDbDAO;

class TenantDbCreationServiceTest {

    private static final String DB = "serp_t1234567890";

    private final SystemTenantDbDAO dao = mock(SystemTenantDbDAO.class);
    private final TenantDbProvisioner provisioner = mock(TenantDbProvisioner.class);
    private final MockEnvironment env = new MockEnvironment()
            .withProperty("Globals.Tenant.PlatformAdminPassword", "platform-test-only");
    private final TenantDbCreationService service = new TenantDbCreationService(dao, provisioner, env);

    @BeforeEach
    void prepare() throws Exception {
        when(dao.nextTenantId()).thenReturn(7L);
        when(provisioner.verify(DB, 7L)).thenReturn("2");
        when(dao.touch(eq(7L), anyString())).thenReturn(1);
        when(dao.markNormal(eq(7L), anyString(), anyString())).thenReturn(1);
    }

    private static TenantCreateRequestVO request() {
        return TenantCreateRequestValidatorTest.request();
    }

    private static SystemTenantDbVO failedRow(Date dbCreatedAt) {
        SystemTenantDbVO row = new SystemTenantDbVO();
        row.setTenantId(7L);
        row.setTenantCode("T1234567890");
        row.setDbName(DB);
        row.setDbStatus("FAILED");
        row.setFailedStep("SEED");
        row.setDbCreatedAt(dbCreatedAt);
        row.setRegisterPayload("{\"company\":{\"businessNo\":\"123-45-67890\",\"companyName\":\"가나다\"},"
                + "\"admin\":{\"loginId\":\"admin.kim\"}}");
        return row;
    }

    private static void assertStatus(org.assertj.core.api.ThrowableAssert.ThrowingCallable call, HttpStatus status) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(status));
    }

    @Test
    void runsEveryStepInOrderAndReturnsTheTemporaryPasswordOnce() throws Exception {
        TenantDbRunResultVO result = service.create(request(), 3L);

        assertThat(result.getDbStatus()).isEqualTo("NORMAL");
        assertThat(result.getTenantId()).isEqualTo(7L);
        assertThat(result.getLoginId()).isEqualTo("admin.kim");
        assertThat(result.getTemporaryPassword()).hasSize(12);
        InOrder order = inOrder(dao, provisioner);
        order.verify(dao).insertTenantDb(org.mockito.ArgumentMatchers.eq(7L), anyString(),
                org.mockito.ArgumentMatchers.eq("T1234567890"), org.mockito.ArgumentMatchers.eq("가나다"),
                org.mockito.ArgumentMatchers.eq(DB), org.mockito.ArgumentMatchers.argThat(
                        payload -> payload.contains("admin.kim") && !payload.toLowerCase().contains("password")),
                org.mockito.ArgumentMatchers.eq(3L));
        order.verify(provisioner).createDatabase(DB, false);
        order.verify(dao).markDbCreated(7L);
        order.verify(provisioner).migrateSchema(DB);
        order.verify(provisioner).upsertTenant(org.mockito.ArgumentMatchers.eq(DB),
                org.mockito.ArgumentMatchers.eq(7L), any());
        order.verify(provisioner).migrateSeed(DB);
        order.verify(provisioner).upsertAccounts(org.mockito.ArgumentMatchers.eq(DB),
                org.mockito.ArgumentMatchers.eq(7L), org.mockito.ArgumentMatchers.eq("platform-test-only"), any(),
                org.mockito.ArgumentMatchers.eq(result.getTemporaryPassword()));
        order.verify(provisioner).verify(DB, 7L);
        order.verify(dao).markNormal(eq(7L), anyString(), eq("2"));
    }

    @Test
    void recordsTheFailedStepWithoutExposingConnectionDetails() throws Exception {
        doThrow(new IllegalStateException("jdbc:postgresql://db-host/x user=owner")).when(provisioner).migrateSeed(DB);

        TenantDbRunResultVO result = service.create(request(), 3L);

        assertThat(result.getDbStatus()).isEqualTo("FAILED");
        assertThat(result.getFailedStep()).isEqualTo("SEED");
        assertThat(result.getMessage()).isNotBlank().doesNotContain("jdbc").doesNotContain("owner");
        assertThat(result.getTemporaryPassword()).isNull();
        verify(dao).markFailed(eq(7L), anyString(), eq("SEED"));
        verify(dao, never()).markNormal(anyLong(), anyString(), anyString());
    }

    @Test
    void explainsAMissingCreateDatabasePrivilege() throws Exception {
        doThrow(new SQLException("permission denied to create database", "42501"))
                .when(provisioner).createDatabase(DB, false);

        TenantDbRunResultVO result = service.create(request(), 3L);

        assertThat(result.getFailedStep()).isEqualTo("DATABASE");
        assertThat(result.getMessage()).contains("CREATEDB");
        verify(dao, never()).markDbCreated(anyLong());
    }

    @Test
    void refusesToStartWithoutThePlatformPassword() {
        env.setProperty("Globals.Tenant.PlatformAdminPassword", " ");

        assertStatus(() -> service.create(request(), 3L), HttpStatus.CONFLICT);
        verifyNoInteractions(dao, provisioner);
    }

    @Test
    void refusesARegisteredBusinessNumber() {
        doThrow(new DuplicateKeyException("uk")).when(dao).insertTenantDb(anyLong(), anyString(), anyString(),
                anyString(), anyString(), anyString(), any());

        assertStatus(() -> service.create(request(), 3L), HttpStatus.CONFLICT);
        verifyNoInteractions(provisioner);
    }

    @Test
    void retryReusesTheDatabaseThisRegistrationCreated() throws Exception {
        when(dao.selectTenantDb(7L)).thenReturn(failedRow(new Date()));
        when(dao.claimForRun(eq(7L), anyString(), eq(3L))).thenReturn(1);

        TenantDbRunResultVO result = service.retry(7L, request(), 3L);

        assertThat(result.getDbStatus()).isEqualTo("NORMAL");
        verify(provisioner).createDatabase(DB, true);
        verify(dao, never()).markDbCreated(anyLong());
        verify(dao).updateInput(eq(7L), anyString(), eq("가나다"), anyString());
    }

    @Test
    void retryIsRefusedWhileAnotherRunHoldsTheRecord() throws Exception {
        when(dao.selectTenantDb(7L)).thenReturn(failedRow(null));
        when(dao.claimForRun(eq(7L), anyString(), eq(3L))).thenReturn(0);

        assertStatus(() -> service.retry(7L, request(), 3L), HttpStatus.CONFLICT);
        verify(provisioner, never()).createDatabase(anyString(), anyBoolean());
    }

    @Test
    void retryCannotChangeTheBusinessNumber() {
        when(dao.selectTenantDb(7L)).thenReturn(failedRow(null));
        TenantCreateRequestVO other = request();
        other.getCompany().setBusinessNo("999-99-99999");

        assertThatThrownBy(() -> service.retry(7L, other, 3L)).isInstanceOf(IllegalArgumentException.class);
        verify(dao, never()).claimForRun(anyLong(), anyString(), any());
    }

    @Test
    void unknownTenantIsNotFound() {
        assertStatus(() -> service.retry(8L, request(), 3L), HttpStatus.NOT_FOUND);
        assertStatus(() -> service.detail(8L), HttpStatus.NOT_FOUND);
    }

    @Test
    void detailReturnsTheStoredInputForRetry() {
        when(dao.selectTenantDb(7L)).thenReturn(failedRow(null));

        assertThat(service.detail(7L).getFailedStep()).isEqualTo("SEED");
        assertThat(service.detail(7L).getRequest().getAdmin().getLoginId()).isEqualTo("admin.kim");
    }

    @Test
    void stopsWhenAnotherRequestHasTakenOver() throws Exception {
        when(dao.touch(eq(7L), anyString())).thenReturn(1, 0);

        TenantDbRunResultVO result = service.create(request(), 3L);

        assertThat(result.getDbStatus()).isEqualTo("FAILED");
        assertThat(result.getMessage()).contains("다른 요청");
        assertThat(result.getTemporaryPassword()).isNull();
        verify(provisioner, never()).migrateSchema(DB);
    }
}
