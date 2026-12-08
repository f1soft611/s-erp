import java.sql.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

import org.apache.commons.dbcp2.BasicDataSource;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;

/** LOT 채번·재고 행 잠금 대기 시간 측정(격리된 임시 PostgreSQL). 실제 매퍼 SQL과 같은 문장을 쓴다. */
public class Bench {

    static final String NEXT = "INSERT INTO tb_id_sequence (generator_key, scope_key_1, scope_key_2, last_issued_value) "
            + "VALUES ('MATERIAL_LOT','1',?,1) ON CONFLICT (generator_key, scope_key_1, scope_key_2) DO UPDATE "
            + "SET last_issued_value = tb_id_sequence.last_issued_value + 1, updated_at = CURRENT_TIMESTAMP RETURNING last_issued_value";
    static final String INS_LOT = "INSERT INTO tb_material_lot (tenant_id, material_id, lot_no) VALUES (1, ?, ?) RETURNING lot_id";
    static final String INS_FIXED = "INSERT INTO tb_material_lot (tenant_id, material_id, lot_no) VALUES (1, ?, ?) "
            + "ON CONFLICT (tenant_id, lot_no) DO NOTHING RETURNING lot_id";
    static final String ADD_ONHAND = "INSERT INTO tb_stock_onhand (tenant_id, warehouse_id, location_code, material_id, lot_id, stock_qty) "
            + "VALUES (1,1,'',?,?,10) ON CONFLICT (tenant_id, warehouse_id, location_code, material_id, lot_id) "
            + "DO UPDATE SET stock_qty = tb_stock_onhand.stock_qty + EXCLUDED.stock_qty";

    static EmbeddedPostgres pg;

    static BasicDataSource POOL;

    static Connection conn() throws Exception {
        if (POOL != null) {
            return POOL.getConnection();
        }
        Connection c = pg.getPostgresDatabase().getConnection();
        return c;
    }

    static double ms(long nanos) {
        return nanos / 1_000_000.0;
    }

    static String stats(List<Double> v) {
        if (v.isEmpty()) {
            return "n=0";
        }
        List<Double> s = new ArrayList<>(v);
        Collections.sort(s);
        double sum = 0;
        for (double d : s) {
            sum += d;
        }
        return String.format("n=%d 평균=%.0fms 중앙=%.0fms 최대=%.0fms", s.size(), sum / s.size(), s.get(s.size() / 2),
                s.get(s.size() - 1));
    }

    public static void main(String[] args) throws Exception {
        pg = EmbeddedPostgres.builder().start();
        try (Connection c = conn(); Statement st = c.createStatement()) {
            st.execute("CREATE TABLE tb_id_sequence (generator_key varchar(100), scope_key_1 varchar(100), scope_key_2 varchar(100), "
                    + "last_issued_value bigint NOT NULL, updated_at timestamp, PRIMARY KEY (generator_key, scope_key_1, scope_key_2))");
            st.execute("CREATE TABLE tb_material_lot (lot_id bigserial PRIMARY KEY, tenant_id bigint NOT NULL, material_id bigint NOT NULL, "
                    + "lot_no varchar(50) NOT NULL, UNIQUE (tenant_id, lot_no))");
            st.execute("CREATE TABLE tb_stock_onhand (stock_onhand_id bigserial PRIMARY KEY, tenant_id bigint, warehouse_id bigint, "
                    + "location_code varchar(50), material_id bigint, lot_id bigint, stock_qty numeric DEFAULT 0, "
                    + "UNIQUE (tenant_id, warehouse_id, location_code, material_id, lot_id))");
            st.execute("SHOW deadlock_timeout");
            try (ResultSet rs = st.getResultSet()) {
                rs.next();
                System.out.println("deadlock_timeout=" + rs.getString(1));
            }
        }
        POOL = new BasicDataSource();
        POOL.setUrl(pg.getJdbcUrl("postgres", "postgres"));
        POOL.setUsername("postgres");
        POOL.setPassword("postgres");
        POOL.setMaxTotal(90);
        POOL.setMaxIdle(90);
        POOL.setMaxWaitMillis(30000);
        List<Connection> warm = new ArrayList<>();
        for (int i = 0; i < 70; i++) {
            warm.add(POOL.getConnection());
        }
        for (Connection w : warm) {
            w.close();
        }
        sequenceInTx();
        sequenceNewTx();
        poolStarvation();
        poolSeparated();
        duplicatesAndGaps();
        fixedLotContention();
        onhandDeadlock();
        fixedLotOrderDeadlock();
        pg.close();
    }

    /** 이전 방식: 채번이 업무 트랜잭션 안에서 행을 잠근 채 업무 시간만큼 유지. */
    static void sequenceInTx() throws Exception {
        for (int hold : new int[] {0, 200, 1000}) {
            System.out.println("\n[S1] 채번이 업무 트랜잭션 안(이전 방식), 동시 20건, 업무 처리 " + hold + "ms");
            run("S1-" + hold, 20, hold, false);
        }
    }

    static void sequenceNewTx() throws Exception {
        for (int hold : new int[] {0, 200, 1000}) {
            System.out.println("\n[S2] 채번 별도 트랜잭션(현재 방식), 동시 20건, 업무 처리 " + hold + "ms");
            run("S2-" + hold, 20, hold, true);
        }
    }

    static void run(String scope, int threads, int hold, boolean separate) throws Exception {
        ExecutorService ex = Executors.newFixedThreadPool(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Double> waits = Collections.synchronizedList(new ArrayList<>());
        List<Future<?>> fs = new ArrayList<>();
        long t0 = System.nanoTime();
        for (int i = 0; i < threads; i++) {
            fs.add(ex.submit(() -> {
                try (Connection biz = conn()) {
                    biz.setAutoCommit(false);
                    start.await();
                    long a = System.nanoTime();
                    if (separate) {
                        try (Connection seq = conn(); PreparedStatement ps = seq.prepareStatement(NEXT)) {
                            ps.setString(1, scope);
                            ps.executeQuery().next();
                        }
                    } else {
                        try (PreparedStatement ps = biz.prepareStatement(NEXT)) {
                            ps.setString(1, scope);
                            ps.executeQuery().next();
                        }
                    }
                    waits.add(ms(System.nanoTime() - a));
                    Thread.sleep(hold);
                    biz.commit();
                } catch (Exception e) {
                    System.out.println("  오류: " + e.getMessage());
                }
                return null;
            }));
        }
        start.countDown();
        for (Future<?> f : fs) {
            f.get();
        }
        ex.shutdown();
        System.out.printf("  채번 대기: %s / 전체 소요 %.0fms%n", stats(waits), ms(System.nanoTime() - t0));
    }

    /** 풀 고갈: 업무 연결 1개를 잡은 채 채번용 연결을 하나 더 요청. */
    static void poolStarvation() throws Exception {
        for (int[] cfg : new int[][] {{8, 8}, {8, 12}, {20, 12}, {20, 20}, {20, 25}}) {
            int max = cfg[0];
            int threads = cfg[1];
            BasicDataSource ds = new BasicDataSource();
            ds.setUrl(pg.getJdbcUrl("postgres", "postgres"));
            ds.setUsername("postgres");
            ds.setPassword("postgres");
            ds.setMaxTotal(max);
            ds.setMaxWaitMillis(3000);
            ExecutorService ex = Executors.newFixedThreadPool(threads);
            CountDownLatch bizHeld = new CountDownLatch(threads);
            AtomicInteger ok = new AtomicInteger();
            AtomicInteger timeout = new AtomicInteger();
            List<Double> waits = Collections.synchronizedList(new ArrayList<>());
            List<Future<?>> fs = new ArrayList<>();
            for (int i = 0; i < threads; i++) {
                fs.add(ex.submit(() -> {
                    try (Connection biz = ds.getConnection()) {
                        biz.setAutoCommit(false);
                        bizHeld.countDown();
                        bizHeld.await(2, TimeUnit.SECONDS); // 모두 업무 연결을 잡을 때까지(최악의 동시 도착)
                        long a = System.nanoTime();
                        try (Connection seq = ds.getConnection()) {
                            waits.add(ms(System.nanoTime() - a));
                            ok.incrementAndGet();
                        }
                        biz.commit();
                    } catch (Exception e) {
                        timeout.incrementAndGet();
                    }
                    return null;
                }));
            }
            for (Future<?> f : fs) {
                f.get();
            }
            ex.shutdown();
            ds.close();
            System.out.printf("%n[S3] 풀 %d개, 동시 저장 %d건(상한 3초): 성공 %d, 연결 대기 초과 %d, 채번용 연결 대기 %s%n", max, threads,
                    ok.get(), timeout.get(), stats(waits));
        }
    }

    static void duplicatesAndGaps() throws Exception {
        System.out.println("\n[S4] 동시 채번 중복·결번: 30스레드 x 20회, 30% 롤백, 같은 약어·입고일");
        int threads = 30;
        int per = 20;
        ExecutorService ex = Executors.newFixedThreadPool(threads);
        AtomicInteger dup = new AtomicInteger();
        AtomicInteger committed = new AtomicInteger();
        AtomicInteger rolled = new AtomicInteger();
        AtomicInteger other = new AtomicInteger();
        List<Future<?>> fs = new ArrayList<>();
        long t0 = System.nanoTime();
        for (int t = 0; t < threads; t++) {
            final int seed = t;
            fs.add(ex.submit(() -> {
                Random r = new Random(seed);
                for (int i = 0; i < per; i++) {
                    try (Connection biz = conn()) {
                        biz.setAutoCommit(false);
                        long seq;
                        try (Connection s = conn(); PreparedStatement ps = s.prepareStatement(NEXT)) {
                            ps.setString(1, "R-20261207");
                            ResultSet rs = ps.executeQuery();
                            rs.next();
                            seq = rs.getLong(1);
                        }
                        try (PreparedStatement ps = biz.prepareStatement(INS_LOT)) {
                            ps.setLong(1, 1);
                            ps.setString(2, "R2026C7" + seq);
                            ps.executeQuery();
                        }
                        if (r.nextInt(10) < 3) {
                            biz.rollback();
                            rolled.incrementAndGet();
                        } else {
                            biz.commit();
                            committed.incrementAndGet();
                        }
                    } catch (SQLException e) {
                        if ("23505".equals(e.getSQLState())) {
                            dup.incrementAndGet();
                        } else {
                            other.incrementAndGet();
                        }
                    } catch (Exception e) {
                        other.incrementAndGet();
                    }
                }
                return null;
            }));
        }
        for (Future<?> f : fs) {
            f.get();
        }
        ex.shutdown();
        long counter;
        try (Connection c = conn(); Statement st = c.createStatement()) {
            ResultSet rs = st.executeQuery("SELECT last_issued_value FROM tb_id_sequence WHERE scope_key_2='R-20261207'");
            rs.next();
            counter = rs.getLong(1);
        }
        System.out.printf("  발급 %d회 → 커밋 %d, 롤백 %d, 중복키 %d, 기타 오류 %d, 카운터 %d (결번 %d), 소요 %.0fms%n", threads * per,
                committed.get(), rolled.get(), dup.get(), other.get(), counter, counter - committed.get(), ms(System.nanoTime() - t0));
    }

    /** 미관리 품목 고정 LOT: 같은 번호를 동시에 처음 만드는 경우의 대기. */
    static void fixedLotContention() throws Exception {
        for (boolean rollback : new boolean[] {false, true}) {
            System.out.println("\n[S5] 미관리 품목 고정 LOT 최초 생성 경합: 먼저 만든 트랜잭션이 1000ms 뒤 " + (rollback ? "롤백" : "커밋")
                    + ", 뒤따르는 5건 (ON CONFLICT DO NOTHING)");
            String lotNo = "X" + (rollback ? "RB" : "OK") + "001";
            CountDownLatch firstInserted = new CountDownLatch(1);
            ExecutorService ex = Executors.newFixedThreadPool(6);
            Future<?> first = ex.submit(() -> {
                try (Connection c = conn()) {
                    c.setAutoCommit(false);
                    try (PreparedStatement ps = c.prepareStatement(INS_FIXED)) {
                        ps.setLong(1, 9);
                        ps.setString(2, lotNo);
                        ps.executeQuery();
                    }
                    firstInserted.countDown();
                    Thread.sleep(1000);
                    if (rollback) {
                        c.rollback();
                    } else {
                        c.commit();
                    }
                } catch (Exception e) {
                    System.out.println("  오류 " + e.getMessage());
                }
                return null;
            });
            firstInserted.await();
            List<Double> waits = Collections.synchronizedList(new ArrayList<>());
            AtomicInteger created = new AtomicInteger();
            AtomicInteger existed = new AtomicInteger();
            List<Future<?>> fs = new ArrayList<>();
            for (int i = 0; i < 5; i++) {
                fs.add(ex.submit(() -> {
                    try (Connection c = conn()) {
                        c.setAutoCommit(false);
                        long a = System.nanoTime();
                        try (PreparedStatement ps = c.prepareStatement(INS_FIXED)) {
                            ps.setLong(1, 9);
                            ps.setString(2, lotNo);
                            ResultSet rs = ps.executeQuery();
                            waits.add(ms(System.nanoTime() - a));
                            if (rs.next()) {
                                created.incrementAndGet();
                            } else {
                                existed.incrementAndGet();
                            }
                        }
                        c.commit();
                    } catch (Exception e) {
                        System.out.println("  오류 " + e.getMessage());
                    }
                    return null;
                }));
            }
            first.get();
            for (Future<?> f : fs) {
                f.get();
            }
            ex.shutdown();
            System.out.printf("  후행 대기: %s, 새로 만듦 %d, 기존 LOT 사용 %d%n", stats(waits), created.get(), existed.get());
        }
    }

    /** 현재고 행 잠금 순서: 반대 순서(이전) vs 정렬(현재). */
    static void onhandDeadlock() throws Exception {
        try (Connection c = conn(); Statement st = c.createStatement()) {
            st.execute("INSERT INTO tb_stock_onhand (tenant_id,warehouse_id,location_code,material_id,lot_id,stock_qty) "
                    + "VALUES (1,1,'',101,1,100),(1,1,'',102,1,100)");
        }
        for (boolean sorted : new boolean[] {false, true}) {
            System.out.println("\n[S6] 현재고 두 행(품목 101, 102)을 두 트랜잭션이 " + (sorted ? "같은(정렬) 순서" : "서로 반대 순서") + "로 갱신");
            ExecutorService ex = Executors.newFixedThreadPool(2);
            CyclicBarrier barrier = new CyclicBarrier(2);
            AtomicInteger deadlocks = new AtomicInteger();
            List<Double> times = Collections.synchronizedList(new ArrayList<>());
            List<Future<?>> fs = new ArrayList<>();
            for (int w = 0; w < 2; w++) {
                final int worker = w;
                fs.add(ex.submit(() -> {
                    long a = System.nanoTime();
                    try (Connection c = conn()) {
                        c.setAutoCommit(false);
                        long[] order = (!sorted && worker == 1) ? new long[] {102, 101} : new long[] {101, 102};
                        try (PreparedStatement ps = c.prepareStatement(ADD_ONHAND)) {
                            ps.setLong(1, order[0]);
                            ps.setLong(2, 1);
                            ps.executeUpdate();
                            if (sorted) {
                                Thread.sleep(300); // 같은 순서면 뒤 트랜잭션이 첫 행에서 기다린다(작업 시간 300ms 가정)
                            } else {
                                barrier.await(5, TimeUnit.SECONDS);
                            }
                            ps.setLong(1, order[1]);
                            ps.setLong(2, 1);
                            ps.executeUpdate();
                        }
                        c.commit();
                    } catch (SQLException e) {
                        if ("40P01".equals(e.getSQLState())) {
                            deadlocks.incrementAndGet();
                        } else {
                            System.out.println("  오류 " + e.getSQLState() + " " + e.getMessage());
                        }
                    } catch (Exception e) {
                        System.out.println("  오류 " + e);
                    }
                    times.add(ms(System.nanoTime() - a));
                    return null;
                }));
            }
            for (Future<?> f : fs) {
                f.get();
            }
            ex.shutdown();
            System.out.printf("  교착 발생 %d건(40P01), 각 트랜잭션 소요 %s%n", deadlocks.get(), stats(times));
        }
    }

    /** 채번을 별도 소형 풀(5개)로 분리한 경우의 풀 고갈 여부. */
    static void poolSeparated() throws Exception {
        for (int[] cfg : new int[][] {{20, 20}, {20, 25}, {20, 40}}) {
            int max = cfg[0];
            int threads = cfg[1];
            BasicDataSource biz = new BasicDataSource();
            BasicDataSource seq = new BasicDataSource();
            for (BasicDataSource d : new BasicDataSource[] {biz, seq}) {
                d.setUrl(pg.getJdbcUrl("postgres", "postgres"));
                d.setUsername("postgres");
                d.setPassword("postgres");
                d.setMaxWaitMillis(3000);
            }
            biz.setMaxTotal(max);
            seq.setMaxTotal(5);
            ExecutorService ex = Executors.newFixedThreadPool(threads);
            CountDownLatch bizHeld = new CountDownLatch(Math.min(threads, max));
            AtomicInteger ok = new AtomicInteger();
            AtomicInteger fail = new AtomicInteger();
            List<Double> waits = Collections.synchronizedList(new ArrayList<>());
            List<Future<?>> fs = new ArrayList<>();
            for (int i = 0; i < threads; i++) {
                fs.add(ex.submit(() -> {
                    try (Connection b = biz.getConnection()) {
                        b.setAutoCommit(false);
                        bizHeld.countDown();
                        bizHeld.await(2, TimeUnit.SECONDS);
                        long a = System.nanoTime();
                        try (Connection s = seq.getConnection(); PreparedStatement ps = s.prepareStatement(NEXT)) {
                            ps.setString(1, "POOLSEP");
                            ps.executeQuery().next();
                        }
                        waits.add(ms(System.nanoTime() - a));
                        Thread.sleep(100); // 업무 처리
                        b.commit();
                        ok.incrementAndGet();
                    } catch (Exception e) {
                        fail.incrementAndGet();
                    }
                    return null;
                }));
            }
            for (Future<?> f : fs) {
                f.get();
            }
            ex.shutdown();
            biz.close();
            seq.close();
            System.out.printf("%n[S7] 업무 풀 %d + 채번 풀 5, 동시 저장 %d건(상한 3초): 성공 %d, 실패 %d, 채번 대기 %s%n", max, threads, ok.get(),
                    fail.get(), stats(waits));
        }
    }

    /** 미관리 품목 고정 LOT 최초 생성 순서: 반대 순서(이전) vs 품목 ID 순(현재). */
    static void fixedLotOrderDeadlock() throws Exception {
        for (boolean sorted : new boolean[] {false, true}) {
            String tag = sorted ? "S" : "U";
            System.out.println("\n[S8] 미관리 품목 A·B 고정 LOT를 두 입고가 처음 만들 때 " + (sorted ? "품목 ID 순(A→B)으로 같은 순서" : "서로 반대 순서(A→B, B→A)"));
            ExecutorService ex = Executors.newFixedThreadPool(2);
            CyclicBarrier barrier = new CyclicBarrier(2);
            AtomicInteger deadlocks = new AtomicInteger();
            AtomicInteger done = new AtomicInteger();
            List<Double> times = Collections.synchronizedList(new ArrayList<>());
            List<Future<?>> fs = new ArrayList<>();
            for (int w = 0; w < 2; w++) {
                final int worker = w;
                fs.add(ex.submit(() -> {
                    long a = System.nanoTime();
                    try (Connection c = conn()) {
                        c.setAutoCommit(false);
                        String[] order = (!sorted && worker == 1) ? new String[] {"XB" + tag, "XA" + tag} : new String[] {"XA" + tag, "XB" + tag};
                        try (PreparedStatement ps = c.prepareStatement(INS_FIXED)) {
                            ps.setLong(1, 9);
                            ps.setString(2, order[0]);
                            ps.executeQuery();
                            if (sorted) {
                                Thread.sleep(300);
                            } else {
                                barrier.await(5, TimeUnit.SECONDS);
                            }
                            ps.setLong(1, 9);
                            ps.setString(2, order[1]);
                            ps.executeQuery();
                        }
                        c.commit();
                        done.incrementAndGet();
                    } catch (SQLException e) {
                        if ("40P01".equals(e.getSQLState())) {
                            deadlocks.incrementAndGet();
                        } else {
                            System.out.println("  오류 " + e.getSQLState() + " " + e.getMessage());
                        }
                    } catch (Exception e) {
                        System.out.println("  오류 " + e);
                    }
                    times.add(ms(System.nanoTime() - a));
                    return null;
                }));
            }
            for (Future<?> f : fs) {
                f.get();
            }
            ex.shutdown();
            System.out.printf("  완료 %d건, 교착 %d건(40P01), 소요 %s%n", done.get(), deadlocks.get(), stats(times));
        }
    }
}
