package egovframework.let.system.tenants.routing;

/**
 * 이 스레드의 업무 SQL이 갈 테넌트 DB 이름. 없으면 중앙 DB다.
 * 트랜잭션이 연결을 잡기 전에 정하고, {@link Scope} 를 닫으면 이전 값으로 돌아간다.
 */
public final class TenantDbContext {

    private static final ThreadLocal<String> CURRENT = new ThreadLocal<>();
    private static final ThreadLocal<Boolean> BACKGROUND = new ThreadLocal<>();

    private TenantDbContext() {
    }

    public static String current() {
        return CURRENT.get();
    }

    /** 예약 작업처럼 연결을 남기지 않아야 하는 처리인지. */
    public static boolean isBackground() {
        return Boolean.TRUE.equals(BACKGROUND.get());
    }

    public static Scope use(String dbName) {
        return select(dbName, false);
    }

    /** 모든 테넌트를 도는 예약 작업용. 쓰고 난 연결을 바로 닫는 풀을 쓴다. */
    public static Scope useInBackground(String dbName) {
        return select(dbName, true);
    }

    private static Scope select(String dbName, boolean background) {
        String previous = CURRENT.get();
        boolean previousBackground = isBackground();
        set(dbName, background);
        return () -> set(previous, previousBackground);
    }

    private static void set(String dbName, boolean background) {
        if (dbName == null) {
            CURRENT.remove();
        } else {
            CURRENT.set(dbName);
        }
        if (background) {
            BACKGROUND.set(Boolean.TRUE);
        } else {
            BACKGROUND.remove();
        }
    }

    public interface Scope extends AutoCloseable {
        @Override
        void close();
    }
}
