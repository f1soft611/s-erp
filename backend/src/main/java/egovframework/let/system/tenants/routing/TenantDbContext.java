package egovframework.let.system.tenants.routing;

/**
 * 이 스레드의 업무 SQL이 갈 테넌트 DB 이름. 없으면 중앙 DB다.
 * 트랜잭션이 연결을 잡기 전에 정하고, {@link Scope} 를 닫으면 이전 값으로 돌아간다.
 */
public final class TenantDbContext {

    private static final ThreadLocal<String> CURRENT = new ThreadLocal<>();

    private TenantDbContext() {
    }

    public static String current() {
        return CURRENT.get();
    }

    public static Scope use(String dbName) {
        String previous = CURRENT.get();
        set(dbName);
        return () -> set(previous);
    }

    private static void set(String dbName) {
        if (dbName == null) {
            CURRENT.remove();
        } else {
            CURRENT.set(dbName);
        }
    }

    public interface Scope extends AutoCloseable {
        @Override
        void close();
    }
}
