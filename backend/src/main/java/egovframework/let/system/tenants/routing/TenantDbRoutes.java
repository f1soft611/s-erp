package egovframework.let.system.tenants.routing;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import egovframework.let.system.tenants.domain.model.SystemTenantDbVO;
import egovframework.let.system.tenants.domain.repository.SystemTenantDbDAO;

/** 테넌트가 어느 DB를 쓰는지 중앙 등록에서 정한다. */
@Component
public class TenantDbRoutes {

    /** 액세스 토큰 수명과 같다. 미사용 처리가 늦어도 이 시간 안에 요청에 반영된다. */
    private static final long REMEMBER_MILLIS = 15 * 60 * 1000L;
    private static final Pattern TENANT_DB = Pattern.compile("serp_t\\d{10}");

    private final SystemTenantDbDAO dao;
    private final String centralDbName;
    private final LongSupplier clock;
    private final Map<Long, Remembered> remembered = new ConcurrentHashMap<>();

    @Autowired
    public TenantDbRoutes(SystemTenantDbDAO dao, Environment env) {
        this(dao, env, System::currentTimeMillis);
    }

    TenantDbRoutes(SystemTenantDbDAO dao, Environment env, LongSupplier clock) {
        this.dao = dao;
        this.clock = clock;
        String url = env.getProperty("Globals." + env.getProperty("Globals.DbType") + ".Url", "");
        this.centralDbName = TenantRoutingDataSource.databaseOf(url);
    }

    /** 일반 요청용. 담아 둔 값이 있으면 다시 읽지 않는다. */
    public Route byTenantId(Long tenantId) {
        Remembered known = remembered.get(tenantId);
        if (known != null && clock.getAsLong() - known.readAt < REMEMBER_MILLIS) {
            return known.route;
        }
        return refresh(tenantId);
    }

    /** 토큰 갱신용. 항상 새로 읽는다. */
    public Route refresh(Long tenantId) {
        return remember(tenantId, dao.selectTenantDb(tenantId));
    }

    /** 로그인용. 항상 새로 읽는다. 등록되지 않은 코드면 null. */
    public Route byTenantCode(String tenantCode) {
        SystemTenantDbVO row = dao.selectTenantDbByCode(tenantCode);
        return row == null ? null : remember(row.getTenantId(), row);
    }

    /**
     * 로그인 없이 여는 링크의 표시를 보고 테넌트 DB를 고른다. 표시가 없거나, 모르는·막힌 테넌트면 null 이며
     * 중앙 DB에서 찾게 되어 "없는 링크"가 된다. 아무 번호나 넣을 수 있어 모르는 번호는 담아 두지 않는다.
     */
    public TenantDbContext.Scope openForToken(String token) {
        Long tenantId = TenantLinkToken.tenantIdOf(token);
        if (tenantId == null) {
            return null;
        }
        Remembered known = remembered.get(tenantId);
        Route route;
        if (known != null && clock.getAsLong() - known.readAt < REMEMBER_MILLIS) {
            route = known.route;
        } else {
            SystemTenantDbVO row = dao.selectTenantDb(tenantId);
            route = row == null ? null : remember(tenantId, row);
        }
        return route == null || route.getDbName() == null ? null : TenantDbContext.use(route.getDbName());
    }

    /** 예약 작업이 돌 테넌트 DB 목록(중앙 DB 제외, 사용 중이고 정상인 것). */
    public List<String> tenantDatabases() {
        List<String> names = new ArrayList<>();
        for (SystemTenantDbVO row : dao.selectTenantDbList()) {
            String dbName = decide(row.getTenantId(), row).getDbName();
            if (dbName != null) {
                names.add(dbName);
            }
        }
        return names;
    }

    /** 중앙 DB를 쓰지 않는 테넌트(전용 DB 또는 막힘). 중앙에 남은 옛 자료를 처리하지 않을 때 쓴다. */
    public List<Long> separatedTenantIds() {
        List<Long> ids = new ArrayList<>();
        for (SystemTenantDbVO row : dao.selectTenantDbList()) {
            Route route = decide(row.getTenantId(), row);
            if (route.getDbName() != null || route.isBlocked()) {
                ids.add(row.getTenantId());
            }
        }
        return ids;
    }

    private Route remember(Long tenantId, SystemTenantDbVO row) {
        Route route = decide(tenantId, row);
        remembered.put(tenantId, new Remembered(route, clock.getAsLong()));
        return route;
    }

    private Route decide(Long tenantId, SystemTenantDbVO row) {
        if (row == null || centralDbName.equals(row.getDbName())) {
            return Route.central(tenantId);
        }
        boolean usable = "NORMAL".equals(row.getDbStatus()) && "Y".equals(row.getUseAt())
                && TENANT_DB.matcher(row.getDbName()).matches();
        return usable ? Route.tenant(tenantId, row.getDbName()) : Route.blocked(tenantId);
    }

    private static final class Remembered {
        private final Route route;
        private final long readAt;

        private Remembered(Route route, long readAt) {
            this.route = route;
            this.readAt = readAt;
        }
    }

    public static final class Route {
        private final Long tenantId;
        private final String dbName;
        private final boolean blocked;

        private Route(Long tenantId, String dbName, boolean blocked) {
            this.tenantId = tenantId;
            this.dbName = dbName;
            this.blocked = blocked;
        }

        public static Route central(Long tenantId) {
            return new Route(tenantId, null, false);
        }

        public static Route tenant(Long tenantId, String dbName) {
            return new Route(tenantId, dbName, false);
        }

        public static Route blocked(Long tenantId) {
            return new Route(tenantId, null, true);
        }

        public Long getTenantId() {
            return tenantId;
        }

        /** 중앙 DB면 null. */
        public String getDbName() {
            return dbName;
        }

        public boolean isBlocked() {
            return blocked;
        }
    }
}
