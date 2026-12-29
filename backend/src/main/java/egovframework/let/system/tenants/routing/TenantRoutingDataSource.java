package egovframework.let.system.tenants.routing;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;

import javax.sql.DataSource;

import org.springframework.jdbc.datasource.AbstractDataSource;

/** {@link TenantDbContext} 에 따라 중앙 풀 또는 테넌트 풀의 연결을 준다. 테넌트 풀은 처음 쓸 때 만든다. */
public class TenantRoutingDataSource extends AbstractDataSource implements AutoCloseable {

    private final DataSource central;
    private final Function<String, DataSource> poolFactory;
    private final Map<String, DataSource> tenantPools = new ConcurrentHashMap<>();

    public TenantRoutingDataSource(DataSource central, Function<String, DataSource> poolFactory) {
        this.central = central;
        this.poolFactory = poolFactory;
    }

    public DataSource getCentral() {
        return central;
    }

    private DataSource target() {
        String dbName = TenantDbContext.current();
        return dbName == null ? central : tenantPools.computeIfAbsent(dbName, poolFactory);
    }

    @Override
    public Connection getConnection() throws SQLException {
        return target().getConnection();
    }

    @Override
    public Connection getConnection(String username, String password) throws SQLException {
        return target().getConnection(username, password);
    }

    @Override
    public void close() throws Exception {
        for (DataSource pool : tenantPools.values()) {
            closeQuietly(pool);
        }
        tenantPools.clear();
        closeQuietly(central);
    }

    private void closeQuietly(DataSource pool) {
        if (pool instanceof AutoCloseable) {
            try {
                ((AutoCloseable) pool).close();
            } catch (Exception ex) {
                logger.warn("connection pool close failed: " + ex.getClass().getName());
            }
        }
    }

    /** JDBC 주소에서 DB 이름 부분. */
    public static String databaseOf(String url) {
        String base = withoutQuery(url);
        return base.substring(base.lastIndexOf('/') + 1);
    }

    /** JDBC 주소의 DB 이름만 바꾼다. */
    public static String withDatabase(String url, String dbName) {
        String base = withoutQuery(url);
        return base.substring(0, base.lastIndexOf('/') + 1) + dbName + url.substring(base.length());
    }

    private static String withoutQuery(String url) {
        int query = url.indexOf('?');
        return query < 0 ? url : url.substring(0, query);
    }
}
