package egovframework.let.system.tenants.routing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import egovframework.let.system.tenants.domain.model.SystemTenantDbVO;
import egovframework.let.system.tenants.domain.repository.SystemTenantDbDAO;

class TenantPublicLinkTest {

    private static final String RANDOM = "AAAAAAAAAAAAAAAAAAAAAA";

    private final SystemTenantDbDAO dao = mock(SystemTenantDbDAO.class);
    private final TenantDbRoutes routes = new TenantDbRoutes(dao, new MockEnvironment()
            .withProperty("Globals.DbType", "postgresql")
            .withProperty("Globals.postgresql.Url", "jdbc:postgresql://h:5432/s-erp_central"), () -> 0L);

    private static SystemTenantDbVO row(long tenantId, String dbName, String status, String useAt) {
        SystemTenantDbVO row = new SystemTenantDbVO();
        row.setTenantId(tenantId);
        row.setDbName(dbName);
        row.setDbStatus(status);
        row.setUseAt(useAt);
        return row;
    }

    @Test
    void aLinkMadeInATenantDatabaseCarriesTheTenant() {
        try (TenantDbContext.Scope scope = TenantDbContext.use("serp_t1111111111")) {
            String code = TenantLinkToken.mark(7L, RANDOM);

            assertThat(code).isEqualTo("7~" + RANDOM);
            assertThat(TenantLinkToken.tenantIdOf(code)).isEqualTo(7L);
            assertThat(TenantLinkToken.isShortCode(code)).isTrue();
        }
    }

    @Test
    void aCentralLinkStaysAsBefore() {
        assertThat(TenantLinkToken.mark(1L, RANDOM)).isEqualTo(RANDOM);
        assertThat(TenantLinkToken.tenantIdOf(RANDOM)).isNull();
        assertThat(TenantLinkToken.isShortCode(RANDOM)).isTrue();
    }

    @Test
    void malformedMarksAreNotAccepted() {
        for (String code : Arrays.asList(null, "~" + RANDOM, "0~" + RANDOM, "a~" + RANDOM, "12345678901~" + RANDOM,
                "7~7~" + RANDOM, "7~x", "7~" + RANDOM + "A")) {
            assertThat(TenantLinkToken.isShortCode(code)).as(String.valueOf(code)).isFalse();
            assertThat(TenantLinkToken.tenantIdOf(code)).as(String.valueOf(code)).isNull();
        }
    }

    @Test
    void aShortCodeNeedsTheExactLength() {
        assertThat(TenantLinkToken.isShortCode("7~short")).isFalse();
    }

    @Test
    void aMarkedLinkOpensItsTenantDatabaseAndRestoresAfterwards() {
        when(dao.selectTenantDb(7L)).thenReturn(row(7L, "serp_t1111111111", "NORMAL", "Y"));

        try (TenantDbContext.Scope scope = routes.openForToken("7~" + RANDOM)) {
            assertThat(TenantDbContext.current()).isEqualTo("serp_t1111111111");
        }
        assertThat(TenantDbContext.current()).isNull();
    }

    @Test
    void blockedAndUnknownTenantsAreLookedUpInTheCentralDatabaseWhereTheCodeDoesNotExist() {
        when(dao.selectTenantDb(8L)).thenReturn(row(8L, "serp_t2222222222", "NORMAL", "N"));

        assertThat(routes.openForToken("8~" + RANDOM)).isNull();
        assertThat(routes.openForToken("9~" + RANDOM)).isNull();
        assertThat(routes.openForToken(RANDOM)).isNull();
        assertThat(TenantDbContext.current()).isNull();
    }

    @Test
    void madeUpTenantNumbersAreNotRemembered() {
        routes.openForToken("9~" + RANDOM);
        routes.openForToken("9~" + RANDOM);

        verify(dao, times(2)).selectTenantDb(9L);
    }

    @Test
    void onlyUsableTenantDatabasesArePolled() {
        when(dao.selectTenantDbList()).thenReturn(Arrays.asList(
                row(1L, "s-erp_central", "NORMAL", "Y"),
                row(7L, "serp_t1111111111", "NORMAL", "Y"),
                row(8L, "serp_t2222222222", "NORMAL", "N"),
                row(9L, "serp_t3333333333", "FAILED", "Y")));

        assertThat(routes.tenantDatabases()).containsExactly("serp_t1111111111");
    }
}
